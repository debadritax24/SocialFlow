import { syncAuthenticatedUser } from '@/lib/auth/sync-user';
import { postService } from '@/lib/services/post.service';
import { PostEditor } from '@/components/posts/post-editor';

export const dynamic = 'force-dynamic';

export default async function NewPostPage() {
  const user = await syncAuthenticatedUser();
  const accounts = await postService.getUserSelectableAccounts(user.id, user.id);

  return (
    <div className="mx-auto max-w-6xl">
      <PostEditor mode="create" accounts={accounts} />
    </div>
  );
}
