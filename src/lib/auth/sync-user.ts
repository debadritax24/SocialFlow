import { auth, currentUser } from '@clerk/nextjs/server';
import { AppError } from '@/lib/api/response';
import { userService } from '@/lib/services/user.service';
import type { UserProfile } from '@/types/user.types';

export async function syncAuthenticatedUser(): Promise<UserProfile> {
  const { userId } = await auth();
  if (!userId) {
    throw new AppError('UNAUTHENTICATED', 'Authentication is required');
  }

  const clerkUser = await currentUser();
  if (!clerkUser) {
    throw new AppError('UNAUTHENTICATED', 'Unable to load authenticated user');
  }

  const primaryEmail =
    clerkUser.emailAddresses.find(
      (email) => email.id === clerkUser.primaryEmailAddressId
    )?.emailAddress ?? clerkUser.emailAddresses[0]?.emailAddress;

  if (!primaryEmail) {
    throw new AppError(
      'VALIDATION_ERROR',
      'Authenticated Clerk user does not have an email address'
    );
  }

  const fullName = [clerkUser.firstName, clerkUser.lastName]
    .filter(Boolean)
    .join(' ')
    .trim();

  return userService.findOrCreateUser({
    clerkUserId: clerkUser.id,
    email: primaryEmail,
    name: fullName || clerkUser.username || null,
    avatarUrl: clerkUser.imageUrl || null,
  });
}
