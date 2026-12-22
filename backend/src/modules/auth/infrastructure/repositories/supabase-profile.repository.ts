import { Injectable } from '@nestjs/common';
import { SupabaseService } from '../../../../infrastructure/supabase/supabase.service.js';
import type {
  ProfileRepositoryPort,
  UserProfile,
} from '../../application/ports/profile-repository.port.js';

@Injectable()
export class SupabaseProfileRepository
  implements ProfileRepositoryPort
{
  constructor(
    private readonly supabaseService: SupabaseService,
  ) {}

  async findById(
    userId: string,
    accessToken: string,
  ): Promise<UserProfile | null> {
    const client =
      this.supabaseService.createUserClient(accessToken);

    const { data, error } = await client
      .from('profiles')
      .select('id, first_name, last_name, role')
      .eq('id', userId)
      .maybeSingle();

    if (error) {
      throw error;
    }

    if (!data) {
      return null;
    }

    return {
      id: data.id,
      firstName: data.first_name,
      lastName: data.last_name,
      role: data.role,
    };
  }
}