import { pixelBasedPreset, type TailwindConfig } from 'react-email';

/**
 * Centralized Tailwind configuration for all email templates
 * This ensures consistent styling across all email communications
 */
export const emailTailwindConfig: TailwindConfig = {
  presets: [pixelBasedPreset],
  theme: {
    extend: {
      colors: {
        // Brand colors - customize these for your brand
        brand: {
          // Official core + secondary palette, per datum.net/brand/color.
          // navy and lime-green below are kept (unrenamed, to avoid a
          // 37+-call-site migration) but are exactly Midnight Fjord and
          // Aurora Moss by value — midnight-fjord/aurora-moss are added
          // here as correctly-named aliases for new templates to use.
          'canyon-clay': '#9C7979',
          'midnight-fjord': '#0C1D31',
          'aurora-moss': '#E6F59F',
          'ocean-swell': '#5F7286',
          'heather-meadow': '#7A6F8A',
          'spring-pasture': '#B3D56F',

          // Utility (status/feedback) palette. No official hex values are
          // published for these on datum.net/brand/color, so each is a
          // darker, more saturated shade within an existing core/secondary
          // family's hue (never an invented out-of-kit hue), picked for
          // legible text/icon contrast on white. Confirmed with
          // @zsmithnyc on #162.
          success: '#52762D', // Aurora Moss / Spring Pasture family (green)
          warning: '#96842C', // Aurora Moss / Spring Pasture family, warmed toward gold
          error: '#762D2D', // Canyon Clay family (red hue, darker/more saturated)
          info: '#3A5879', // Ocean Swell / Midnight Fjord family (blue)

          navy: '#0c1d31',
          cream: '#f6f6f5',
          'light-gray': '#E8E7E4',
          'lime-green': '#e6f59f',
          'dark-navy-blue': '#111e34',
          'light-pink': '#ecd0d0',
          mauve: '#91757b',
          'navy-muted': '#14233d',
          orange: '#ff6b35',
          tuscany: '#c49d9d',
          indigo: '#2d3948',
          'pearl-gray': '#efefed',
          'green-dark': '#4d6356',
          'warm-white': '#f5f5f3',
        },
      },
      fontSize: {
        sm: '13px',
        '4.5': '17px',
        '5.5': '22px',
        '2xl': '28px',
      },
      spacing: {
        '4.5': '17px',
        '5.5': '22px',
        '10.5': '40px',
      },
      fontFamily: {
        sans: [
          'system-ui',
          '-apple-system',
          'BlinkMacSystemFont',
          '"Segoe UI"',
          'Roboto',
          'sans-serif',
        ],
      },
    },
  },
};
