import { Module } from '@nestjs/common';
import { InvitationService } from './invitation.service';
import {
  StoreInvitationController,
  PublicInvitationController,
} from './invitation.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppConfigModule } from '../../config/config.module';
import { Invitation } from '../../entities/invitation.entity';
import { Role } from '../../entities/role.entity';
import { StoreUser } from '../../entities/store-user.entity';
import { Store } from '../../entities/store.entity';
import { User } from '../../entities/User.entity'; // ✅ AJOUTÉ
import { MyLoggerModule } from '../../my-logger/my-logger.module';
import { AuthModule } from '../auth/auth.module';
import { EmailService } from '../../common/email/email.service';
import { RequestContextModule } from '../../common/context/request-context/request-context.module';
import { WhatsAppModule } from '../../common/WHATSAPP/Whatsapp.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Invitation, 
      User,        // ✅ IMPORTANT - Nécessaire pour créer des Users
      Store, 
      Role, 
      StoreUser
    ]),
    AppConfigModule,
    MyLoggerModule,
    RequestContextModule,
    AuthModule,
    WhatsAppModule,
  ],
  providers: [InvitationService, EmailService],
  controllers: [StoreInvitationController, PublicInvitationController],
  exports: [InvitationService],
})
export class InvitationModule {}