export class AskQuestionResponseDto {
  success: boolean;
  answer: string;
  sources?: string[];
  chunkCount?: number;
  modelUsed?: string;
  processingTime?: number;

  constructor(partial: Partial<AskQuestionResponseDto>) {
    Object.assign(this, partial);
  }
}