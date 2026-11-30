import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Bill, BillStatus } from '../entities/bill.entity';
import { Patient } from '../entities/patient.entity';
import { CreateBillDto } from './dto/create-bill.dto';
import { UpdateBillDto } from './dto/update-bill.dto';

@Injectable()
export class BillsService {
  constructor(
    @InjectRepository(Bill) private readonly bills: Repository<Bill>,
    @InjectRepository(Patient) private readonly patients: Repository<Patient>
  ) {}

  findAll() {
    return this.bills.find({ relations: { patient: true }, order: { createdAt: 'DESC' } });
  }

  async findOne(id: number) {
    const bill = await this.bills.findOne({ where: { id }, relations: { patient: true, payments: true } });
    if (!bill) throw new NotFoundException('Bill not found');
    return bill;
  }

  async create(dto: CreateBillDto) {
    await this.ensurePatient(dto.patientId);
    return this.bills.save(this.bills.create({
      patientId: dto.patientId,
      description: dto.description,
      amount: dto.amount.toFixed(2),
      tax: dto.tax.toFixed(2),
      totalAmount: (dto.amount + dto.tax).toFixed(2),
      status: BillStatus.Pending
    }));
  }

  async update(id: number, dto: UpdateBillDto) {
    const bill = await this.bills.findOneBy({ id });
    if (!bill) throw new NotFoundException('Bill not found');
    if (bill.status === BillStatus.Paid) throw new ConflictException('Paid bills cannot be edited');
    if (dto.patientId !== undefined) {
      await this.ensurePatient(dto.patientId);
      bill.patientId = dto.patientId;
    }
    if (dto.description !== undefined) bill.description = dto.description;
    if (dto.amount !== undefined) bill.amount = dto.amount.toFixed(2);
    if (dto.tax !== undefined) bill.tax = dto.tax.toFixed(2);
    bill.totalAmount = (Number(bill.amount) + Number(bill.tax)).toFixed(2);
    return this.bills.save(bill);
  }

  async remove(id: number) {
    const bill = await this.bills.findOneBy({ id });
    if (!bill) throw new NotFoundException('Bill not found');
    if (bill.status === BillStatus.Paid) throw new ConflictException('Paid bills cannot be deleted');
    await this.bills.remove(bill);
    return { message: 'Bill deleted' };
  }

  private async ensurePatient(id: number) {
    if (!(await this.patients.exist({ where: { id } }))) throw new NotFoundException('Patient not found');
  }
}
