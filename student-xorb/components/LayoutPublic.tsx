import type { ReactNode } from 'react';
import HeaderPublic from './HeaderPublic';
import FooterPublic from './FooterPublic';

type Props = {
  children: ReactNode;
};

export default function LayoutPublic({ children }: Props) {
  return (
    <div className="public-site">
      <HeaderPublic />
      <div className="public-content">{children}</div>
      <FooterPublic />
    </div>
  );
}
