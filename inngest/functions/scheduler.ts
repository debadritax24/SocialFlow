import { inngest } from '../client';
import { schedulingService } from '@/lib/services/scheduling.service';

export const schedulerFunction = inngest.createFunction(
  { id: 'scheduler-check', name: 'Check Due Scheduled Posts' },
  { cron: '*/1 * * * *' },
  async ({ step }) => {
    const duePosts = await step.run('find-due-posts', () =>
      schedulingService.findDueScheduledPosts()
    );

    if (duePosts.length === 0) {
      return { dispatched: 0 };
    }

    await step.sendEvent(
      'dispatch-publish-jobs',
      duePosts.map((post) => ({
        name: 'post/publish.requested' as const,
        data: { postId: post.id },
      }))
    );

    return { dispatched: duePosts.length };
  }
);
