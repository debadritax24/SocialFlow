import { EventSchemas, Inngest } from 'inngest';

type SocialFlowEvents = {
  'post/publish.requested': {
    data: {
      postId: string;
    };
  };
};

export const inngest = new Inngest({
  id: 'socialflow',
  schemas: new EventSchemas().fromRecord<SocialFlowEvents>(),
});
