// ProjectNav.tsx
// Nav for every individual project page: the same tabs as the rest of the
// site, with the tab the project belongs to highlighted.
import React from 'react';
import { useRouter } from 'next/router';
import TabNav from './TabNav';

// Project pages listed under Collab/Design. Everything else is Producer.
const COLLAB_DESIGN_PAGES = [
  '/polyplaza',
  '/zine',
  '/tarot',
  '/saveyalla',
  '/wildbreeze',
  '/cafe',
  '/yesican',
  '/jam-jars',
  '/art-pocketbook',
  '/untravelable',
  '/broll',
];

const ProjectNav = () => {
  const { pathname } = useRouter();
  const activeHref = COLLAB_DESIGN_PAGES.includes(pathname) ? '/collaboration' : '/';
  return <TabNav activeHref={activeHref} />;
};

export default ProjectNav;
