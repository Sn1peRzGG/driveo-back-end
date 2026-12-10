import {
	AbilityBuilder,
	createMongoAbility,
	ExtractSubjectType,
	InferSubjects,
} from '@casl/ability'
import { Injectable } from '@nestjs/common'
import { User } from '../users/user.schema'

export enum Action {
	Manage = 'manage',
	Create = 'create',
	Read = 'read',
	Update = 'update',
	Delete = 'delete',
}

type ResourceSubject =
	| 'Vehicle'
	| 'Booking'
	| 'Brand'
	| 'Model'
	| 'Category'
	| 'City'
	| 'OneWayFee'
	| 'PromoCode'
	| 'Contact'
	| 'GlobalLog'
	| 'AdminLog'

type Subjects = InferSubjects<typeof User | ResourceSubject | 'all'>

export type AppAbility = ReturnType<typeof createMongoAbility>

const MANAGEMENT_SUBJECTS: ResourceSubject[] = ['Booking', 'Vehicle']
const CATALOG_SUBJECTS: ResourceSubject[] = [
	'Brand',
	'Model',
	'Category',
	'City',
	'OneWayFee',
	'PromoCode',
]
const LOG_SUBJECTS: ResourceSubject[] = ['GlobalLog', 'AdminLog']

@Injectable()
export class CaslAbilityFactory {
	createForUser(user: { _id: string; role: string }) {
		const { can, cannot, build } = new AbilityBuilder(createMongoAbility)

		switch (user.role) {
			case 'OWNER':
				can(Action.Manage, 'all')
				break
			case 'SYSADMIN':
				can(Action.Manage, 'all')
				cannot(Action.Delete, User, { role: 'OWNER' })
				break
			case 'FLEET_ADMIN':
				can(Action.Read, 'all')
				can(Action.Manage, MANAGEMENT_SUBJECTS)
				can(Action.Manage, CATALOG_SUBJECTS)
				can([Action.Read, Action.Update], User)
				break
			case 'ADMIN':
				can(Action.Read, 'all')
				can(Action.Manage, MANAGEMENT_SUBJECTS)
				can([Action.Read, Action.Update], User)
				cannot(Action.Read, 'PromoCode')
				break
			default:
				can(Action.Read, User, { _id: user._id })
				can(Action.Update, User, { _id: user._id })
		}

		const canViewLogs = user.role === 'OWNER' || user.role === 'SYSADMIN'
		if (!canViewLogs) cannot(Action.Manage, LOG_SUBJECTS)
		cannot([Action.Create, Action.Update, Action.Delete], LOG_SUBJECTS)
		cannot([Action.Update, Action.Delete], 'Contact')

		return build({
			detectSubjectType: item =>
				item.constructor as ExtractSubjectType<Subjects>,
		})
	}
}
