import { syncAuthenticatedUser } from '@/lib/auth/sync-user';
import { postService } from '@/lib/services/post.service';
import { PostsListClient } from '@/components/posts/posts-list-client';

export const dynamic = 'force-dynamic';

export default async function PostsPage() {
  const user = await syncAuthenticatedUser();
  const initialData = await postService.listPosts(
    user.id,
    { limit: 10, offset: 0, sort: '-createdAt' },
    user.id
  );

  return <PostsListClient initialData={initialData} />;
}
