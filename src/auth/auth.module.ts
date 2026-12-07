import { Global, Module, forwardRef } from '@nestjs/common'
import { ConfigModule, ConfigService } from '@nestjs/config'
import { JwtModule, type JwtSignOptions } from '@nestjs/jwt'
import { PassportModule } from '@nestjs/passport'
import { UsersModule } from '../users/users.module'
import { AuthController } from './auth.controller'
import { AuthService } from './auth.service'
import { CaslAbilityFactory } from './casl-ability.factory'
import { JwtStrategy } from './jwt.strategy'
import { LoginThrottlerGuard } from './login-throttler.guard'

@Global()
@Module({
	imports: [
		ConfigModule,
		forwardRef(() => UsersModule),
		PassportModule,
		JwtModule.registerAsync({
			imports: [ConfigModule],
			inject: [ConfigService],
			useFactory: (configService: ConfigService) => ({
				secret: configService.getOrThrow<string>('JWT_SECRET'),
				signOptions: {
					expiresIn: configService.get<string>(
						'JWT_EXPIRES_IN',
						'7d',
					) as JwtSignOptions['expiresIn'],
				},
			}),
		}),
	],
	providers: [
		AuthService,
		JwtStrategy,
		LoginThrottlerGuard,
		CaslAbilityFactory,
	],
	controllers: [AuthController],
	exports: [AuthService, CaslAbilityFactory],
})
export class AuthModule {}
