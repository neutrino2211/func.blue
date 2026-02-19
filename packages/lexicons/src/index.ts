import defLexicon from '../lexicons/blue/func/def.json' with { type: 'json' };
import deployLexicon from '../lexicons/blue/func/deploy.json' with { type: 'json' };
import subscriptionLexicon from '../lexicons/blue/func/subscription.json' with { type: 'json' };
import scheduleLexicon from '../lexicons/blue/func/schedule.json' with { type: 'json' };
import platformLexicon from '../lexicons/blue/func/platform.json' with { type: 'json' };
import deploymentLexicon from '../lexicons/blue/func/deployment.json' with { type: 'json' };
import invokeLexicon from '../lexicons/blue/func/invoke.json' with { type: 'json' };
import getPlatformStatusLexicon from '../lexicons/blue/func/getPlatformStatus.json' with { type: 'json' };
import setSecretLexicon from '../lexicons/blue/func/setSecret.json' with { type: 'json' };
import deleteSecretLexicon from '../lexicons/blue/func/deleteSecret.json' with { type: 'json' };

export const lexicons = {
  'blue.func.def': defLexicon,
  'blue.func.deploy': deployLexicon,
  'blue.func.subscription': subscriptionLexicon,
  'blue.func.schedule': scheduleLexicon,
  'blue.func.platform': platformLexicon,
  'blue.func.deployment': deploymentLexicon,
  'blue.func.invoke': invokeLexicon,
  'blue.func.getPlatformStatus': getPlatformStatusLexicon,
  'blue.func.setSecret': setSecretLexicon,
  'blue.func.deleteSecret': deleteSecretLexicon,
} as const;

export const NSID = {
  Def: 'blue.func.def',
  Deploy: 'blue.func.deploy',
  Subscription: 'blue.func.subscription',
  Schedule: 'blue.func.schedule',
  Platform: 'blue.func.platform',
  Deployment: 'blue.func.deployment',
  Invoke: 'blue.func.invoke',
  GetPlatformStatus: 'blue.func.getPlatformStatus',
  SetSecret: 'blue.func.setSecret',
  DeleteSecret: 'blue.func.deleteSecret',
} as const;

export type LexiconId = keyof typeof lexicons;

export {
  defLexicon,
  deployLexicon,
  subscriptionLexicon,
  scheduleLexicon,
  platformLexicon,
  deploymentLexicon,
  invokeLexicon,
  getPlatformStatusLexicon,
  setSecretLexicon,
  deleteSecretLexicon,
};
