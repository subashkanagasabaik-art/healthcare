import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Bill, BillStatus } from '../entities/bill.entity';
import { Patient } from '../entities/patient.entity';

@Injectable()
export class DashboardService {
  constructor(
    @InjectRepository(Patient) private readonly patients: Repository<Patient>,
    @InjectRepository(Bill) private readonly bills: Repository<Bill>
  ) {}

  async summary() {
    const [totalPatients, totalBills, paid, pending, recentPatients, recentBills] = await Promise.all([
      this.patients.count(),
      this.bills.count(),
      this.bills.createQueryBuilder('bill')
        .select('COALESCE(SUM(bill.totalAmount), 0)', 'value')
        .where('bill.status = :status', { status: BillStatus.Paid })
        .getRawOne<{ value: string }>(),
      this.bills.createQueryBuilder('bill')
        .select('COALESCE(SUM(bill.totalAmount), 0)', 'value')
        .where('bill.status != :status', { status: BillStatus.Paid })
        .getRawOne<{ value: string }>(),
      this.patients.find({ order: { createdAt: 'DESC' }, take: 5 }),
      this.bills.find({ relations: { patient: true }, order: { createdAt: 'DESC' }, take: 5 })
    ]);

    return {
      totalPatients,
      totalBills,
      totalPaidAmount: Number(paid?.value || 0),
      totalPendingAmount: Number(pending?.value || 0),
      recentPatients,
      recentBills
    };
  }
}
