import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import { AppAbility, CaslAbilityFactory } from './casl-ability.factory'
import { CHECK_POLICIES_KEY } from './check-policies.decorator'

interface IPolicyHandler {
	handle(ability: AppAbility): boolean
}

type PolicyHandlerCallback = (ability: AppAbility) => boolean

export type PolicyHandler = IPolicyHandler | PolicyHandlerCallback

@Injectable()
export class PoliciesGuard implements CanActivate {
	constructor(
		private reflector: Reflector,
		private caslAbilityFactory: CaslAbilityFactory,
	) {}

	canActivate(context: ExecutionContext): boolean {
		const policyHandlers =
			this.reflector.get<PolicyHandler[]>(
				CHECK_POLICIES_KEY,
				context.getHandler(),
			) || []

		if (policyHandlers.length === 0) {
			return true
		}

		const request = context.switchToHttp().getRequest()
		const user = request.user
		if (!user) return false

		const ability = this.caslAbilityFactory.createForUser(user)

		return policyHandlers.every(handler =>
			typeof handler === 'function'
				? handler(ability)
				: handler.handle(ability),
		)
	}
}
