import { Controller, Post, Body, Param, Delete } from '@nestjs/common';
import { UserService } from './user.service';
import { CreateUserDto } from './dto/create-user.dto';

@Controller('user')
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Post()
  async create(@Body() createUserDto: CreateUserDto) {
    return this.userService.createOrFindUser(createUserDto);
  }

  @Post('reset/:telegramUserId')
  async reset(@Param('telegramUserId') telegramUserId: string) {
    return this.userService.resetUserData(telegramUserId);
  }

  @Delete(':telegramUserId')
  async remove(@Param('telegramUserId') telegramUserId: string) {
    return this.userService.deleteUser(telegramUserId);
  }
}