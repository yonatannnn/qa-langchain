import { Module } from '@nestjs/common';
import { TextStorageService } from './text-storage.service';
import { TextStorageController } from './text-storage.controller';
import { VectorStoreModule } from '../vector-store/vector-store.module';
import { UserModule } from '../user/user.module';

@Module({
  imports: [VectorStoreModule, UserModule],
  providers: [TextStorageService],
  controllers: [TextStorageController],
  exports: [TextStorageService],
})
export class TextStorageModule {}