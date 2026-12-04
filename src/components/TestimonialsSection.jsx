import { motion } from 'motion/react';
import { useStore } from '../context/StoreContext.jsx';
import { Reveal, StaggerContainer, staggerItemVariants } from './MotionPrimitives.jsx';

export default function TestimonialsSection() {
  const { siteConfig } = useStore();
  const visibleTestimonials = (siteConfig.testimonials || []).filter((item) => item.visible !== false);

  if (visibleTestimonials.length === 0) return null;

  return (
    <section className="testimonials-section">
      <div className="container">
        <Reveal className="section-header text-center">
          <span className="section-subtitle">Momentos Dulces</span>
          <h2 className="section-title">Lo que dicen quienes ya probaron</h2>
          <p className="section-description">
            Cada desayuno sorpresa, cada merienda compartida y cada box regalada es lo que nos mueve.
          </p>
        </Reveal>

        <StaggerContainer className="testimonials-grid" stagger={0.09}>
          {visibleTestimonials.map((item) => {
            const stars = Math.max(1, Math.min(5, Number(item.rating) || 5));
            const initials =
              item.initials ||
              item.name
                .trim()
                .split(/\s+/)
                .slice(0, 2)
                .map((p) => p[0]?.toUpperCase() || '')
                .join('') ||
              'AB';
            return (
              <motion.div
                key={item.id || item.name}
                variants={staggerItemVariants}
                whileHover={{ y: -6 }}
                className={`testimonial-card ${item.highlight ? 'highlight-card' : ''}`}
              >
                <div className="testimonial-stars">
                  {Array.from({ length: stars }, (_, idx) => (
                    <i key={idx} className="fa-solid fa-star"></i>
                  ))}
                </div>
                <p className="testimonial-text">{item.text}</p>
                <div className="testimonial-author">
                  <div className="author-avatar">{initials}</div>
                  <div className="author-info">
                    <strong>{item.name}</strong>
                    <span>{item.meta}</span>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </StaggerContainer>
      </div>
    </section>
  );
}
