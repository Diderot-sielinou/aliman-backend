import { Test, TestingModule } from '@nestjs/testing';
import { StoreInvitationController } from './invitation.controller';

describe('InvitationController', () => {
  let controller: StoreInvitationController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [StoreInvitationController],
    }).compile();

    controller = module.get<StoreInvitationController>(StoreInvitationController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
