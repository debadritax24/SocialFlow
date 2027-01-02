import { inngest } from '../client';
import { publishingService } from '@/lib/services/publishing.service';

export const publisherFunction = inngest.createFunction(
  {
    id: 'post-publisher',
    name: 'Publish Scheduled Post',
    retries: 3,
  },
  { event: 'post/publish.requested' },
  async ({ event, step }) => {
    const { postId } = event.data;

    return step.run('publish-post-targets', () =>
      publishingService.publishPost(postId)
    );
  }
);
