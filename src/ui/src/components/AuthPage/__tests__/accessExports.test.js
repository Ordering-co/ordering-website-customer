import { describe, expect, it, vi } from 'vitest'

// src/setupTests.js replaces these contexts and hooks, which hides a name the page imports and the real module lacks.
// Each one is read from the real module: everything the access page uses exists and is exported.
const USED = [
  ['~components/contexts/ApiContext', ['useApi']],
  ['~components/contexts/ConfigContext', ['useConfig']],
  ['~components/contexts/EventContext', ['useEvent']],
  ['~components/contexts/LanguageContext', ['useLanguage']],
  ['~components/contexts/OptimizationLoadContext', ['useOptimizationLoad']],
  ['~components/contexts/OrderContext', ['useOrder']],
  ['~components/contexts/ReferralContext', ['useReferral']],
  ['~components/contexts/SessionContext', ['useSession']],
  ['~components/contexts/SiteContext', ['useSite']],
  ['~components/contexts/UtilsContext', ['useUtils']],
  ['~components/contexts/ValidationsFieldsContext', ['useValidationFields']],
  ['~components/components/LoginForm', ['LoginForm']],
  ['~components/components/SignupForm', ['SignupForm']],
  ['~components/components/ForgotPasswordForm', ['ForgotPasswordForm']],
  ['~components/components/ReCaptcha', ['ReCaptcha']],
  ['~ui/hooks/useOnlineStatus', ['useOnlineStatus']],
  ['~ui/hooks/useRecaptcha', ['useRecaptcha']],
  ['~ui/utils', ['sortInputFields']],
  ['~ui/src/components/GoogleLogin', ['GoogleLoginButton']],
  ['~ui/src/components/FacebookLogin', ['FacebookLoginButton']],
  ['~ui/src/components/AppleLogin', ['AppleLogin']],
  ['~ui/src/components/InputPhoneNumber', ['InputPhoneNumber']],
  ['~ui/src/components/SignUpForm/SignupReferralField', ['SignupReferralField']],
  ['~ui/src/components/SignUpForm/referralSignupUrl', ['searchWithoutReferralCode']],
  ['~/utils/formApiFeedback', ['getFormApiFeedback']],
  ['~/utils/authForm', ['AUTH_FORM', 'authSocialVisible', 'authSignupLinkVisible', 'authLoginLinkVisible', 'signupPromotionsVisible']],
  ['~/utils/partnerSignup', ['isPartnerSignupAllowed']],
  ['~/utils/siteBranding', ['getSiteName', 'themeModeLogo']],
  ['~/utils/integrationIds', ['validFacebookAppId']],
  ['~/utils/socialLogin', ['isSocialLoginEnabled']]
]

describe('what the access page imports', () => {
  it.each(USED)('%s exports %j', async (module, names) => {
    const actual = await vi.importActual(module)
    names.forEach((name) => expect(actual[name], `${module} → ${name}`).toBeDefined())
  })
})
