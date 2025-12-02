import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Pinecone } from '@pinecone-database/pinecone';
import { OpenAIEmbeddings } from '@langchain/openai';
import { DocumentChunk, VectorStoreResponse } from './interfaces/vector-store.interface';
import * as crypto from 'crypto';

@Injectable()
export class VectorStoreService implements OnModuleInit {
  private readonly logger = new Logger(VectorStoreService.name);
  private pinecone: Pinecone;
  private embeddings: OpenAIEmbeddings;
  private indexName = 'telegram-ai';

  constructor(private configService: ConfigService) {}

  async onModuleInit() {
    await this.initializeVectorStore();
  }

  private async initializeVectorStore() {
    try {
      const apiKey = this.configService.get<string>('PINECONE_API_KEY');
      
      if (!apiKey) {
        throw new Error('PINECONE_API_KEY is not configured');
      }

      this.pinecone = new Pinecone({
        apiKey: apiKey,
      });

      this.embeddings = new OpenAIEmbeddings({
        openAIApiKey: this.configService.get<string>('OPENAI_API_KEY'),
        model: 'text-embedding-3-small',
      });

      await this.ensureIndexExists();
      this.logger.log('Vector store initialized successfully');
    } catch (error) {
      this.logger.error('Failed to initialize vector store', error);
      throw error;
    }
  }

  private async ensureIndexExists() {
    try {
      const indexList = await this.pinecone.listIndexes();
      const indexExists = indexList.indexes?.some(index => index.name === this.indexName);

      if (!indexExists) {
        this.logger.log(`Creating Pinecone index: ${this.indexName}`);
        await this.pinecone.createIndex({
          name: this.indexName,
          dimension: 1536,
          metric: 'cosine',
          spec: {
            serverless: {
              cloud: 'aws',
              region: 'us-east-1',
            },
          },
        });
        await this.waitForIndexReady();
      }
    } catch (error) {
      this.logger.error('Error ensuring index exists', error);
      throw error;
    }
  }

  private async waitForIndexReady(retries = 10, delay = 3000): Promise<void> {
    for (let i = 0; i < retries; i++) {
      try {
        const indexDescription = await this.pinecone.describeIndex(this.indexName);
        if (indexDescription.status?.ready) {
          this.logger.log('Pinecone index is ready');
          return;
        }
        this.logger.log(`Waiting for index to be ready... (attempt ${i + 1}/${retries})`);
        await new Promise(resolve => setTimeout(resolve, delay));
      } catch (error) {
        this.logger.warn(`Failed to check index status: ${error.message}`);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
    throw new Error('Pinecone index not ready after maximum retries');
  }

  async storeUserText(
    telegramUserId: string,
    text: string,
    source: string = 'user_input'
  ): Promise<VectorStoreResponse> {
    try {
      // Generate a unique session ID for this storage operation
      const sessionId = crypto.randomBytes(8).toString('hex');
      
      // Split text into chunks with unique IDs
      const chunks = this.splitTextIntoChunks(text, telegramUserId, sessionId);
      
      this.logger.log(`Generated ${chunks.length} chunks for user ${telegramUserId}`);

      // Generate embeddings for each chunk
      const embeddings = await this.embeddings.embedDocuments(
        chunks.map(chunk => chunk.content)
      );

      // Prepare vectors for Pinecone with proper metadata types
      const vectors = chunks.map((chunk, index) => ({
        id: chunk.id,
        values: embeddings[index],
        metadata: {
          content: chunk.content,
          telegramUserId: chunk.metadata.telegramUserId,
          source: chunk.metadata.source,
          chunkIndex: chunk.metadata.chunkIndex,
          sessionId: chunk.metadata.sessionId,
          totalChunks: chunk.metadata.totalChunks,
          createdAt: chunk.metadata.createdAt.toISOString(),
        },
      }));

      // Store in Pinecone
      const index = this.pinecone.index(this.indexName);
      await index.upsert(vectors);

      this.logger.log(`Stored ${chunks.length} chunks for user: ${telegramUserId}, session: ${sessionId}`);

      return {
        success: true,
        message: `Successfully stored ${chunks.length} text chunks`,
        chunkIds: chunks.map(chunk => chunk.id),
      };
    } catch (error) {
      this.logger.error('Error storing text in vector store', error);
      return {
        success: false,
        message: `Failed to store text: ${error.message}`,
      };
    }
  }

  async searchSimilarTexts(
    telegramUserId: string,
    query: string,
    limit: number = 5,
  ): Promise<DocumentChunk[]> {
    try {
      // Generate embedding for the query
      const queryEmbedding = await this.embeddings.embedQuery(query);

      // Search in Pinecone
      const index = this.pinecone.index(this.indexName);
      const results = await index.query({
        vector: queryEmbedding,
        filter: { telegramUserId: { $eq: telegramUserId } },
        topK: limit,
        includeMetadata: true,
      });

      return results.matches.map(match => ({
        id: match.id,
        content: match.metadata.content as string,
        metadata: {
          telegramUserId: match.metadata.telegramUserId as string,
          source: match.metadata.source as string,
          chunkIndex: match.metadata.chunkIndex as number,
          sessionId: match.metadata.sessionId as string,
          totalChunks: match.metadata.totalChunks as number,
          createdAt: new Date(match.metadata.createdAt as string),
        },
        embedding: match.values,
      }));
    } catch (error) {
      this.logger.error('Error searching similar texts', error);
      return [];
    }
  }

  async getUserChunksCount(telegramUserId: string): Promise<number> {
    try {
      // Use a dummy query to get all chunks for this user
      const index = this.pinecone.index(this.indexName);
      const results = await index.query({
        vector: new Array(1536).fill(0), // Zero vector to get random results
        filter: { telegramUserId: { $eq: telegramUserId } },
        topK: 10000, // Maximum allowed by Pinecone
        includeMetadata: true,
      });

      return results.matches.length;
    } catch (error) {
      this.logger.error('Error getting user chunks count', error);
      return 0;
    }
  }

  async resetUserVectors(telegramUserId: string): Promise<void> {
    try {
      const index = this.pinecone.index(this.indexName);
      
      // Query to get all vector IDs for this user
      // Since deleteMany with filters may not work, we query first and delete by IDs
      const results = await index.query({
        vector: new Array(1536).fill(0), // Zero vector to get all results
        filter: { telegramUserId: { $eq: telegramUserId } },
        topK: 10000, // Maximum allowed by Pinecone
        includeMetadata: false, // We only need IDs
      });

      if (results.matches.length === 0) {
        this.logger.log(`No vectors found for user: ${telegramUserId}`);
        return;
      }

      // Extract IDs and delete them
      const idsToDelete = results.matches.map(match => match.id);
      
      // Delete in batches if needed (Pinecone may have limits)
      const batchSize = 1000;
      for (let i = 0; i < idsToDelete.length; i += batchSize) {
        const batch = idsToDelete.slice(i, i + batchSize);
        await index.deleteMany(batch);
      }
      
      this.logger.log(`Reset ${idsToDelete.length} vectors for user: ${telegramUserId}`);
    } catch (error) {
      this.logger.error('Error resetting user vectors', error);
      throw error;
    }
  }

  private splitTextIntoChunks(
    text: string, 
    telegramUserId: string, 
    sessionId: string
  ): DocumentChunk[] {
    const chunkSize = 800;
    const overlap = 100;
    const chunks: DocumentChunk[] = [];

    // Simple paragraph-based chunking for better context
    const paragraphs = text.split('\n\n').filter(p => p.trim().length > 0);
    
    let currentChunk = '';
    let chunkIndex = 0;

    for (const paragraph of paragraphs) {
      const trimmedParagraph = paragraph.trim();
      
      if ((currentChunk + trimmedParagraph).length > chunkSize && currentChunk.length > 0) {
        // Save current chunk
        chunks.push({
          id: `${telegramUserId}_${sessionId}_${chunkIndex}`,
          content: currentChunk.trim(),
          metadata: {
            telegramUserId,
            source: 'user_input',
            chunkIndex: chunkIndex,
            sessionId: sessionId,
            totalChunks: 0, // Will be updated later
            createdAt: new Date(),
          },
        });
        
        // Start new chunk with overlap
        const sentences = currentChunk.split('. ');
        const overlapSentences = sentences.slice(-3); // Last 3 sentences as overlap
        currentChunk = overlapSentences.join('. ') + ' ' + trimmedParagraph;
        chunkIndex++;
      } else {
        currentChunk += (currentChunk ? ' ' : '') + trimmedParagraph;
      }
    }

    // Add the last chunk if any content remains
    if (currentChunk.trim().length > 0) {
      chunks.push({
        id: `${telegramUserId}_${sessionId}_${chunkIndex}`,
        content: currentChunk.trim(),
        metadata: {
          telegramUserId,
          source: 'user_input',
          chunkIndex: chunkIndex,
          sessionId: sessionId,
          totalChunks: chunkIndex + 1,
          createdAt: new Date(),
        },
      });
    }

    // Update totalChunks for all chunks
    chunks.forEach(chunk => {
      chunk.metadata.totalChunks = chunks.length;
    });

    return chunks;
  }
}