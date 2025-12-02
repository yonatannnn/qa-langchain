import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { UserModule } from './modules/user/user.module';
import { VectorStoreModule } from './modules/vector-store/vector-store.module';
import { TextStorageModule } from './modules/text-storage/text-storage.module';
import { ChatModule } from './modules/chat/chat.module';
import { QuizModule } from './modules/quiz/quiz.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    MongooseModule.forRoot(process.env.MONGODB_URI),
    UserModule,
    VectorStoreModule,
    TextStorageModule,
    ChatModule,
    QuizModule
  ],
})
export class AppModule {}