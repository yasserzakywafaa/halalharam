import type { ReactNode } from 'react'
import type { Locale } from '../../../lib/application/shared/types.ts'
import { ListItemButton, ListItemIcon, ListItemText } from '@mui/material'
import { RefreshOutlined, Settings } from '@mui/icons-material'
import { useTranslation } from 'react-i18next'
import { LanguageSwitcher } from '@yasserzakywafaa/client-core/web/i18n'
import { SettingsPanel, SettingsPanelRow, ThemeSwitcher } from '@yasserzakywafaa/client-core/web'
import { useColorMode, useLocale } from '../../../lib/application/AppContextProviders.tsx'

/**
 * Gear button that opens client-core's SettingsPanel: the default pill theme
 * switcher, a segmented language row and Refresh App.
 * This app has no account store, so language changes write languagePreference.
 */
export default function SettingsMenuButton({ children }: { children?: ReactNode }) {
  const { t } = useTranslation('common')
  const { themePreference, setThemePreference } = useColorMode()
  const { setLanguage } = useLocale()

  const handleOnLanguageChange = (lang: string) => {
    setLanguage(lang as Locale)
  }

  return (
    <SettingsPanel
      id='settings-button'
      label={t('settings.menu')}
      icon={
        <>
          <Settings fontSize='medium' color='primary' />
          {children}
        </>
      }
    >
      <ThemeSwitcher value={themePreference} onChange={setThemePreference} t={t} />
      <SettingsPanelRow label={t('settings.language')}>
        <LanguageSwitcher
          variant='segmented'
          label={t('settings.language')}
          onLanguageChange={handleOnLanguageChange}
        />
      </SettingsPanelRow>
      <ListItemButton onClick={() => window.location.reload()}>
        <ListItemIcon>
          <RefreshOutlined fontSize='medium' color='primary' />
        </ListItemIcon>
        <ListItemText primary={t('settings.refreshApp')} />
      </ListItemButton>
    </SettingsPanel>
  )
}
