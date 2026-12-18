import { Button as ButtonPrimitive } from '@base-ui/react/button';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'group/button inline-flex shrink-0 items-center justify-center rounded-sm border bg-clip-padding text-sm whitespace-nowrap transition-colors outline-none select-none focus-visible:ring-2 focus-visible:ring-[#14532D]/40 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*="size-"])]:size-4',
  {
    variants: {
      variant: {
        default:
          'bg-[#14532D] hover:bg-[#0F3D21] text-[#F9FCFA] border-[#0F3D21]/40 shadow-sm font-medium tracking-wide',
        outline:
          'bg-[#FFFFFF] hover:bg-[#EDF5F0] text-[#141815] border-[#E2EBE5] shadow-sm font-medium',
        secondary:
          'bg-[#EDF5F0] hover:bg-[#E3EFE7] text-[#141815] border-[#E2EBE5] font-medium',
        ghost:
          'border-transparent hover:bg-[#EDF5F0] hover:text-[#141815] text-[#526057]',
        destructive:
          'border-rose-700/25 bg-rose-700 text-[#F9FCFA] hover:bg-rose-800 shadow-sm font-medium',
        link: 'border-transparent text-[#14532D] underline-offset-4 hover:underline',
      },
      size: {
        default: 'h-9 gap-2 px-4',
        xs: 'h-7 gap-1 px-2.5 text-xs',
        sm: 'h-8 gap-1.5 px-3 text-xs',
        lg: 'h-11 gap-2 px-5 text-sm',
        icon: 'size-9',
        'icon-xs': 'size-7',
        'icon-sm': 'size-8',
        'icon-lg': 'size-10',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

export const BRAND_PRIMARY_BTN_CLASS =
  'rounded-sm shadow-sm bg-[#14532D] hover:bg-[#0F3D21] text-[#F9FCFA] border border-[#0F3D21]/40 transition-colors font-medium tracking-wide focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14532D]/40';

export const BRAND_SECONDARY_BTN_CLASS =
  'rounded-sm shadow-sm bg-[#FFFFFF] hover:bg-[#EDF5F0] text-[#141815] border border-[#E2EBE5] transition-colors font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14532D]/40';

function Button({
  className,
  variant = 'default',
  size = 'default',
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
