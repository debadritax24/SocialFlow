import { serve } from 'inngest/next';
import { inngest } from '../../../../inngest/client';
import { publisherFunction } from '../../../../inngest/functions/publisher';
import { schedulerFunction } from '../../../../inngest/functions/scheduler';

export const { GET, POST, PUT } = serve({
  client: inngest,
  functions: [schedulerFunction, publisherFunction],
});
