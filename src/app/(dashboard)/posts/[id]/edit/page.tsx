import { notFound } from 'next/navigation';
import { AppError } from '@/lib/api/response';
import { syncAuthenticatedUser } from '@/lib/auth/sync-user';
import { postService } from '@/lib/services/post.service';
import { postIdSchema } from '@/lib/validators/post.validator';
import { PostEditor } from '@/components/posts/post-editor';

export const dynamic = 'force-dynamic';

interface EditPostPageProps {
  params: Promise<{ id: string }>;
}

export default async function EditPostPage({ params }: EditPostPageProps) {
  const { id } = await params;
  const parsedId = postIdSchema.safeParse(id);
  if (!parsedId.success) {
    notFound();
  }

  const user = await syncAuthenticatedUser();

  let post;
  try {
    post = await postService.getPostById(parsedId.data, user.id, user.id);
  } catch (error) {
    if (error instanceof AppError && error.code === 'NOT_FOUND') {
      notFound();
    }
    throw error;
  }

  const accounts = await postService.getUserSelectableAccounts(user.id, user.id);

  return (
    <div className="mx-auto max-w-6xl">
      <PostEditor mode="edit" initialPost={post} accounts={accounts} />
    </div>
  );
}
