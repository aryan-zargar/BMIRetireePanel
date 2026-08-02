import React from "react";
import { Link, useNavigate } from "react-router-dom";
import SearchOffRoundedIcon from "@mui/icons-material/SearchOffRounded";

export default function NotFound() {
  const navigate = useNavigate();

  return (
    <div
      dir="rtl"
      className="
      min-h-screen
      flex
      items-center
      justify-center
      bg-gradient-to-br
      from-orange-50
      via-white
      to-orange-100
      px-4
      overflow-hidden
      relative
      "
    >

      {/* Floating background shapes */}

      <div
        className="
        absolute
        -top-20
        -right-20
        w-72
        h-72
        rounded-full
        bg-orange-400/20
        blur-3xl
        "
      />

      <div
        className="
        absolute
        -bottom-24
        -left-24
        w-80
        h-80
        rounded-full
        bg-orange-600/20
        blur-3xl
        "
      />


      {/* Small floating bubbles */}

      <div
        className="
        absolute
        top-1/4
        left-20
        w-5
        h-5
        rounded-full
        bg-orange-400/40
        animate-bounce
        "
      />

      <div
        className="
        absolute
        top-20
        right-1/3
        w-3
        h-3
        rounded-full
        bg-orange-600/40
        animate-pulse
        "
      />

      <div
        className="
        absolute
        bottom-1/4
        right-16
        w-6
        h-6
        rounded-full
        bg-orange-300/50
        "
      />


      {/* Card - unchanged */}

      <div
        className="
        relative
        z-10
        w-full
        max-w-md
        bg-white
        rounded-3xl
        border
        border-orange-100
        shadow-lg
        shadow-orange-100/50
        p-6
        text-center
        "
      >

        {/* 404 Icon */}

        <div
          className="
          mx-auto
          w-16
          h-16
          rounded-2xl
          bg-orange-100
          flex
          items-center
          justify-center
          mb-5
          "
        >
          <SearchOffRoundedIcon
            className="text-orange-600"
            sx={{
              fontSize: 34
            }}
          />
        </div>


        <h1
          className="
          text-6xl
          font-extrabold
          text-orange-600
          leading-none
          "
        >
          ۴۰۴
        </h1>


        <h2
          className="
          mt-4
          text-xl
          font-bold
          text-gray-800
          "
        >
          صفحه پیدا نشد
        </h2>


        <p
          className="
          mt-3
          text-sm
          leading-7
          text-gray-500
          "
        >
          متأسفانه صفحه‌ای که به دنبال آن هستید وجود ندارد
          یا منتقل شده است.
        </p>


        <div
          className="
          mt-6
          flex
          gap-3
          justify-center
          "
        >

          <Link
            to="/"
            className="
            px-5
            py-2.5
            rounded-xl
            bg-orange-600
            hover:bg-orange-700
            text-white
            text-sm
            font-medium
            transition
            "
          >
            صفحه اصلی
          </Link>


        </div>


        <div
          className="
          mt-5
          text-xs
          text-gray-400
          "
        >
          خطای ۴۰۴
        </div>

      </div>

    </div>
  );
}