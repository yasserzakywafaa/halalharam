import { useState, type MouseEvent, type ReactNode, useId } from 'react'
import type { Locale } from '../../../lib/application/shared/types.ts'
import { Box, Divider, ListItemIcon, ListSubheader, Typography } from '@mui/material'
import {
  CheckRounded,
  DarkModeOutlined,
  LightModeOutlined,
  RefreshOutlined,
  Settings,
  SettingsBrightnessOutlined,
} from '@mui/icons-material'
import Menu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'
import { useTheme } from '@mui/material/styles'
import { useTranslation } from 'react-i18next'
import { LanguageSwitcher } from '@yasserzakywafaa/client-core/web/i18n'
import { useThemeSwitcher } from '@yasserzakywafaa/client-core/web'
import { useColorMode, useLocale } from '../../../lib/application/AppContextProviders.tsx'

const THEME_ICONS = {
  system: SettingsBrightnessOutlined,
  light: LightModeOutlined,
  dark: DarkModeOutlined,
}

/**
 * Same gear menu as aodit / talepod / the boilerplate SettingsMenuButton.
 * Theme and language rows, including language flags, come from client-core.
 * This app has no account store, so language changes write languagePreference.
 */
export default function SettingsMenuButton({ children }: { children?: ReactNode }) {
  const { t } = useTranslation('common')
  const { themePreference, setThemePreference } = useColorMode()
  const { setLanguage } = useLocale()
  const muiTheme = useTheme()
  const [element, setElement] = useState<HTMLElement | null>(null)
  // Headless client-core theme state: each option is its own menu item so arrow keys reach it.
  const theme = useThemeSwitcher({ value: themePreference, onChange: setThemePreference, t })
  const themeHeadingId = useId()
  // MUI activates menu items on every Enter keydown; drop auto-repeat so a held Enter
  // (e.g. the one that opened the menu) cannot pick a theme or trigger an action.
  const stopEnterRepeat = (event: { key: string; repeat: boolean; preventDefault: () => void; stopPropagation: () => void }) => {
    if (event.key === 'Enter' && event.repeat) {
      event.preventDefault()
      event.stopPropagation()
    }
  }
  const isOpen = Boolean(element)
  const dark = muiTheme.palette.mode === 'dark'
  const accentColor = muiTheme.palette.primary.main
  const menuFg = dark ? '#FFFFFF' : '#111729'
  const iconFg = dark ? '#E4ECF8' : accentColor

  const buttonHoverStylePrimary = {
    '&:hover': {
      bgcolor: muiTheme.palette.action.hover,
      '& .MuiTypography-root': { color: menuFg },
      '& .MuiSvgIcon-root': { color: iconFg },
    },
  }

  const handleMenuButtonClick = (event: MouseEvent<HTMLElement>) => {
    setElement(event.currentTarget)
  }

  const handleCloseMenu = () => setElement(null)

  const handleOnRefreshClick = () => {
    window.location.reload()
  }

  const handleOnLanguageChange = (lang: string) => {
    setLanguage(lang as Locale)
  }

  return (
    <>
      <Box
        component='button'
        type='button'
        id='settings-button'
        aria-label={t('settings.menu')}
        aria-haspopup="true"
        aria-expanded={isOpen ? 'true' : undefined}
        aria-controls={isOpen ? 'settings-menu' : undefined}
        sx={{
          border: 0,
          p: 0,
          bgcolor: 'transparent',
          color: 'inherit',
          font: 'inherit',
          display: 'flex',
          alignItems: 'center',
          cursor: 'pointer',
        }}
        onClick={handleMenuButtonClick}
      >
        <Settings fontSize="medium" color="primary" />
        {children}
      </Box>

      <Menu
        open={isOpen}
        anchorEl={element}
        disableScrollLock
        id="settings-menu"
        elevation={0}
        slotProps={{
          list: {
            'aria-labelledby': 'settings-button', onKeyDownCapture: stopEnterRepeat,
            sx: { py: 1.25, bgcolor: 'transparent' },
          },
          paper: {
            sx: {
              mt: 1,
              minWidth: 300,
              color: menuFg,
              bgcolor: dark ? '#121212' : '#FFFFFF',
              backgroundImage: 'none',
              border: '1px solid #89AEDB',
              borderRadius: '12px',
              boxShadow: 'none',
              overflowX: 'hidden',
              overflowY: 'auto',
            },
          },
        }}
        variant="menu"
        onClose={handleCloseMenu}
      >
        <ListSubheader role="presentation" id={themeHeadingId} disableSticky sx={{ lineHeight: '32px', bgcolor: 'transparent' }}>
          {theme.label}
        </ListSubheader>
        {theme.options.map((option) => {
          const Icon = THEME_ICONS[option.value]
          return (
            <MenuItem
              key={option.value}
              role="menuitemradio"
              aria-describedby={themeHeadingId}
              aria-checked={option.selected}
              selected={option.selected}
              sx={{ color: menuFg, py: 1.25 }}
              onClick={option.select}
              // Enter selects on press and closes on release, so a held Enter cannot reopen the menu;
              // Space selects and keeps the menu open (WAI-ARIA menu pattern).
              onKeyDown={(event) => {
                if (event.key === 'Enter') event.currentTarget.dataset.enterDown = 'true'
              }}
              onKeyUp={(event) => {
                if (event.key === 'Enter' && event.currentTarget.dataset.enterDown) handleCloseMenu()
              }}
            >
              <ListItemIcon>
                <Icon fontSize="medium" sx={{ color: iconFg }} />
              </ListItemIcon>
              <Typography variant="body1" sx={{ flex: 1, color: menuFg }}>
                {option.label}
              </Typography>
              {option.selected && <CheckRounded fontSize="small" sx={{ ml: 2, color: accentColor }} />}
            </MenuItem>
          )
        })}
        <Divider />

        <LanguageSwitcher
          styles={{ ...buttonHoverStylePrimary }}
          onLanguageChange={handleOnLanguageChange}
        />

        <MenuItem sx={{ ...buttonHoverStylePrimary, color: menuFg, py: 1.25 }} onClick={handleOnRefreshClick}>
          <RefreshOutlined fontSize="medium" sx={{ mr: 1.5, color: iconFg }} />
          <Typography variant="body1" sx={{ color: menuFg }}>
            {t('settings.refreshApp')}
          </Typography>
        </MenuItem>
      </Menu>
    </>
  )
}
