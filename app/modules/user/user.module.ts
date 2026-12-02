import { Module } from '@scccccccc/elpis/nest';
import { StatusProvider } from './status.provider';
import { UserService } from './user.service';

@Module({
  providers: [UserService, StatusProvider],
  exports: [UserService],
})
export class UserModule {}
