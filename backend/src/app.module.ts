import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from './auth/auth.module';
import { Bill } from './entities/bill.entity';
import { Patient } from './entities/patient.entity';
import { Payment } from './entities/payment.entity';
import { User } from './entities/user.entity';
import { BillsModule } from './bills/bills.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { PatientsModule } from './patients/patients.module';
import { PaymentsModule } from './payments/payments.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        url: config.get<string>('DATABASE_URL'),
        entities: [User, Patient, Bill, Payment],
        synchronize: false,
        autoLoadEntities: true
      })
    }),
    AuthModule,
    PatientsModule,
    BillsModule,
    PaymentsModule,
    DashboardModule
  ]
})
export class AppModule {}
