import { motion } from 'motion/react';
import { useState } from 'react';
import { useStore } from '../context/StoreContext.jsx';
import { BUSINESS_CONFIG } from '../data/catalog.js';
import DepthCarousel from './DepthCarousel.jsx';
import { Reveal } from './MotionPrimitives.jsx';

export default function InstagramSection() {
  const { siteConfig } = useStore();
  const [activeIndex, setActiveIndex] = useState(0);

  const posts = (siteConfig.instagramGallery || []).filter((p) => p?.image);
  if (posts.length === 0) return null;

  const safeIndex = Math.min(activeIndex, posts.length - 1);

  return (
    <section className="instagram-section">
      <div className="container text-center">
        <Reveal>
          <span className="section-subtitle">Seguinos en Instagram</span>
          <h2 className="section-title">{BUSINESS_CONFIG.instagramHandle}</h2>
          <p className="section-description">Novedades, sabores del día y todo lo que sale del horno.</p>
        </Reveal>

        <Reveal delay={0.08} y={20}>
          <div className="relative mx-auto mt-6 h-[430px] w-full max-w-[1040px] sm:mt-8 sm:h-[520px] md:h-[570px]">
            <DepthCarousel
              key={posts.map((p) => p.id || p.image.slice(0, 32)).join('|')}
              items={posts}
              cardWidth={390}
              cardHeight={490}
              radius={20}
              tint="#2E160A"
              depth={240}
              spread={115}
              tilt={20}
              tiltDirection="right"
              perspective={1400}
              visibleCards={4}
              falloff={0.2}
              blur={5}
              autoplay
              autoplayDelay={3200}
              loop
              onChange={(idx) => setActiveIndex(idx)}
            />
          </div>
          <p className="mt-2 text-xs font-medium text-[#76553C] sm:text-sm">
            {posts[safeIndex]?.alt}
          </p>
        </Reveal>

        <div className="mt-4">
          <motion.a
            whileHover={{ y: -2, scale: 1.02 }}
            whileTap={{ scale: 0.97 }}
            href={BUSINESS_CONFIG.instagramUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-outline"
          >
            <i className="fa-brands fa-instagram"></i> Seguir {BUSINESS_CONFIG.instagramHandle}
          </motion.a>
        </div>
      </div>
    </section>
  );
}
