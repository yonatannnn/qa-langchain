import { IsOptional, IsNumber } from 'class-validator';

export class StoreTextResponseDto {
  success: boolean;
  message: string;
  
  @IsOptional()
  chunkIds?: string[];
  
  @IsOptional()
  @IsNumber()
  chunksCount?: number;
  
  @IsOptional()
  @IsNumber()
  totalUserChunks?: number;

  constructor(partial: Partial<StoreTextResponseDto>) {
    Object.assign(this, partial);
  }
}