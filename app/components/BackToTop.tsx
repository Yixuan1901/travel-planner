
"use client";

import { useEffect, useState } from "react";

export default function BackToTop() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setVisible(window.scrollY > 300);
    };

    window.addEventListener("scroll", handleScroll, {
      passive: true,
    });

    handleScroll();

    return () => {
      window.removeEventListener("scroll", handleScroll);
    };
  }, []);

  if (!visible) return null;

  return (
    <>
      <style jsx>{`
        .back-to-top {
          display: none;
        }

        @media (max-width: 768px) {
          .back-to-top {
            display: flex;
            position: fixed;
            right: 20px;
            bottom: 24px;
            width: 46px;
            height: 46px;
            align-items: center;
            justify-content: center;
            border: none;
            border-radius: 50%;
            background: #71845E;
            color: #FFFFFF;
            font-size: 25px;
            font-weight: 800;
            box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
            cursor: pointer;
            z-index: 9999;
            transition: transform 0.2s;
          }

          .back-to-top:active {
            transform: scale(0.92);
          }
        }
      `}</style>

      <button
        className="back-to-top"
        onClick={() =>
          window.scrollTo({
            top: 0,
            behavior: "smooth",
          })
        }
        aria-label="Back to top"
        title="Back to top"
      >
        ↑
      </button>
    </>
  );
}
