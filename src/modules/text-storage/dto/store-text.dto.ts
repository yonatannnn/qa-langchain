import { IsString, IsNotEmpty, IsOptional } from 'class-validator';

export class StoreTextDto {
  @IsString()
  @IsNotEmpty()
  telegramUserId: string;

  @IsString()
  @IsNotEmpty()
  telegramUsername: string;

  @IsString()
  @IsNotEmpty()
  text: string;

  @IsString()
  @IsOptional()
  source?: string = 'user_input';
}