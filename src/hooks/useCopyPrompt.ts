import { copyText } from '../lib/clipboard'
import { useToast } from './useToast'
import { useUi } from './useUi'

/**
 * Copie un prompt d'entreprises et le confirme. Si le navigateur refuse l'accès au presse-papiers, le texte s'affiche
 * pour être copié à la main : le travail n'est pas perdu.
 */
export function useCopyPrompt(): (text: string, label?: string) => Promise<boolean> {
  const { notify } = useToast()
  const { showPrompt } = useUi()
  return async (text, label = 'Prompt') => {
    if (await copyText(text)) {
      notify(`${label} copié ! Vous pouvez maintenant le coller dans Claude.`)
      return true
    }
    notify('Le navigateur a refusé la copie. Le prompt est affiché : copiez-le à la main.', 'error')
    showPrompt({
      kind: 'companyCvs',
      title: `${label} à copier à la main`,
      text,
      noImport: true,
      steps: ['Cliquez dans le texte ci-dessous, puis faites Ctrl + A et Ctrl + C.', 'Collez-le dans une nouvelle conversation Claude et joignez votre CV original.'],
    })
    return false
  }
}
