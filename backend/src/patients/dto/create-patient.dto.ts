import { IsEmail, IsEnum, IsInt, IsString, Max, Min, MinLength, MaxLength } from 'class-validator';
import { Type } from 'class-transformer';
import { PatientGender } from '../../entities/patient.entity';

export class CreatePatientDto {
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name: string;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(125)
  age: number;

  @IsEnum(PatientGender)
  gender: PatientGender;

  @IsString()
  @MinLength(5)
  @MaxLength(30)
  phone: string;

  @IsEmail()
  @MaxLength(255)
  email: string;

  @IsString()
  @MinLength(3)
  @MaxLength(2000)
  address: string;
}
