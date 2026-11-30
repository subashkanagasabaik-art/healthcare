import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsWhere, ILike, Repository } from 'typeorm';
import { Bill } from '../entities/bill.entity';
import { Patient, PatientGender } from '../entities/patient.entity';
import { CreatePatientDto } from './dto/create-patient.dto';
import { UpdatePatientDto } from './dto/update-patient.dto';

@Injectable()
export class PatientsService {
  constructor(
    @InjectRepository(Patient) private readonly patients: Repository<Patient>,
    @InjectRepository(Bill) private readonly bills: Repository<Bill>
  ) {}

  findAll(search?: string, gender?: PatientGender) {
    const where: FindOptionsWhere<Patient> = {};
    if (search?.trim()) where.name = ILike(`%${search.trim()}%`);
    if (gender) where.gender = gender;
    return this.patients.find({ where, order: { createdAt: 'DESC' } });
  }

  async findOne(id: number) {
    const patient = await this.patients.findOne({ where: { id }, relations: { bills: true } });
    if (!patient) throw new NotFoundException('Patient not found');
    return patient;
  }

  async create(dto: CreatePatientDto) {
    await this.ensureEmailAvailable(dto.email);
    return this.patients.save(this.patients.create({ ...dto, email: dto.email.toLowerCase() }));
  }

  async update(id: number, dto: UpdatePatientDto) {
    const patient = await this.patients.findOneBy({ id });
    if (!patient) throw new NotFoundException('Patient not found');
    if (dto.email) await this.ensureEmailAvailable(dto.email, id);
    Object.assign(patient, dto, dto.email ? { email: dto.email.toLowerCase() } : {});
    return this.patients.save(patient);
  }

  async remove(id: number) {
    const patient = await this.patients.findOneBy({ id });
    if (!patient) throw new NotFoundException('Patient not found');
    if (await this.bills.exist({ where: { patientId: id } })) {
      throw new ConflictException('This patient has bills and cannot be deleted');
    }
    await this.patients.remove(patient);
    return { message: 'Patient deleted' };
  }

  private async ensureEmailAvailable(email: string, exceptId?: number) {
    const existing = await this.patients.createQueryBuilder('patient')
      .where('LOWER(patient.email) = LOWER(:email)', { email })
      .getOne();
    if (existing && existing.id !== exceptId) throw new ConflictException('A patient with this email already exists');
  }
}
