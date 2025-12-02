export interface DocumentChunk {
  id: string;
  content: string;
  metadata: {
    telegramUserId: string;
    source: string;
    chunkIndex: number;
    sessionId: string;
    totalChunks: number;
    createdAt: Date;
  };
  embedding?: number[];
}

export interface VectorStoreResponse {
  success: boolean;
  message: string;
  chunkIds?: string[];
}

export interface PineconeMetadata {
  content: string;
  telegramUserId: string;
  source: string;
  chunkIndex: number;
  sessionId: string;
  totalChunks: number;
  createdAt: string;
}