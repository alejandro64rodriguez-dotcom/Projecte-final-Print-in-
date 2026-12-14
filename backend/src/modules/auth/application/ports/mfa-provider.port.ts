import type {
  MfaFactor,
  MfaAssurance,
  MfaEnrollment,
  MfaChallenge,
} from '../../domain/entities/mfa.entity.js';
import type { Session } from '../../domain/entities/session.entity.js';

export interface EnrollMfaData {
  readonly accessToken: string;
  readonly friendlyName: string;
}

export interface ChallengeMfaData {
  readonly accessToken: string;
  readonly factorId: string;
}

export interface VerifyMfaData {
  readonly accessToken: string;
  readonly factorId: string;
  readonly challengeId: string;
  readonly code: string;
}

export interface EnrollMfaPort {
  enroll(data: EnrollMfaData): Promise<MfaEnrollment>;
}

export interface ChallengeMfaPort {
  challenge(data: ChallengeMfaData): Promise<MfaChallenge>;
}

export interface VerifyMfaPort {
  verify(data: VerifyMfaData): Promise<Session>;
}

export interface ListMfaFactorsPort {
  listFactors(accessToken: string): Promise<readonly MfaFactor[]>;
}

export interface MfaAssurancePort {
  getAssuranceLevel(accessToken: string): Promise<MfaAssurance>;
}

export interface MfaProviderPort
  extends EnrollMfaPort,
    ChallengeMfaPort,
    VerifyMfaPort,
    ListMfaFactorsPort,
    MfaAssurancePort {}