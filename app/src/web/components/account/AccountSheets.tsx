import { accountSheet } from '../../lib/accountSheet'
import { useStore } from '../../lib/store'
import { CodeSheet } from './CodeSheet'
import { DeleteSheet } from './DeleteSheet'
import { SignInSheet } from './SignInSheet'
import { SignOutSheet } from './SignOutSheet'
import { WhoseSheet } from './WhoseSheet'

/** The account's sheets, over whatever screen is open. Once, at the root. */
export function AccountSheets() {
  const sheet = useStore(accountSheet)
  return (
    <>
      {sheet?.show === 'code' && <CodeSheet fresh={sheet.fresh} />}
      {sheet?.show === 'sign-in' && <SignInSheet />}
      {sheet?.show === 'sign-out' && <SignOutSheet />}
      {sheet?.show === 'delete' && <DeleteSheet />}
      <WhoseSheet />
    </>
  )
}
