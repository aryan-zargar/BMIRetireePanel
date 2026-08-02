import React from "react";
import { Link } from "react-router-dom";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 via-white to-orange-100 flex items-center justify-center overflow-hidden relative">
      {/* Background floating blobs */}
      <div className="absolute top-20 left-20 w-72 h-72 bg-orange-400/20 rounded-full blur-3xl animate-pulse" />
      <div className="absolute bottom-20 right-20 w-96 h-96 bg-orange-600/20 rounded-full blur-3xl animate-pulse delay-700" />

      {/* Floating dots */}
      <div className="absolute inset-0 pointer-events-none">
        {[...Array(20)].map((_, i) => (
          <span
            key={i}
            className="absolute w-2 h-2 bg-orange-600/30 rounded-full animate-bounce"
            style={{
              top: `${Math.random() * 100}%`,
              left: `${Math.random() * 100}%`,
              animationDelay: `${i * 0.15}s`,
            }}
          />
        ))}
      </div>

      {/* Main Card */}
      <div className="relative z-10 max-w-xl w-full mx-6">
        <div
          className="
          bg-white/70 backdrop-blur-xl
          border border-orange-200
          shadow-2xl shadow-orange-200/50
          rounded-3xl
          p-10
          text-center
          "
        >
          {/* 404 */}
          <div className="relative">
            <h1
              className="
              text-[160px]
              md:text-[200px]
              font-black
              leading-none
              bg-gradient-to-r
              from-orange-700
              via-orange-600
              to-orange-400
              bg-clip-text
              text-transparent
              select-none
              "
            >
              404
            </h1>

            {/* Floating icon */}
            <div
              className="
              absolute
              top-10
              right-10
              bg-orange-600
              text-white
              rounded-full
              w-16
              h-16
              flex
              items-center
              justify-center
              shadow-lg
              shadow-orange-600/40
              animate-bounce
              "
            >
              ?
            </div>
          </div>

          <h2 className="text-3xl font-bold text-gray-900 mt-4">
            Lost in Space?
          </h2>

          <p className="text-gray-600 mt-4 max-w-md mx-auto">
            The page you are looking for doesn't exist or has been moved.
            Don't worry, even the best explorers get lost sometimes.
          </p>

          {/* Buttons */}
          <div className="mt-8 flex flex-col sm:flex-row gap-4 justify-center">
            <Link
              to="/"
              className="
              px-8
              py-3
              rounded-xl
              bg-orange-600
              hover:bg-orange-700
              text-white
              font-semibold
              shadow-lg
              shadow-orange-600/30
              transition-all
              hover:-translate-y-1
              "
            >
              Back Home
            </Link>

            <button
              onClick={() => window.history.back()}
              className="
              px-8
              py-3
              rounded-xl
              border-2
              border-orange-600
              text-orange-700
              font-semibold
              hover:bg-orange-50
              transition-all
              "
            >
              Go Back
            </button>
          </div>

          {/* Footer */}
          <div className="mt-10 text-sm text-gray-400">
            Error Code: <span className="text-orange-600 font-bold">404</span>
          </div>
        </div>
      </div>
    </div>
  );
}