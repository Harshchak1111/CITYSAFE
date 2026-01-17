import React, { useEffect } from "react"

const CustomCursor = () => {
    useEffect(() => {
        const cursor = document.querySelector(".custom-cursor")
        if (!cursor) return

        const handleMove = e => {
            cursor.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`
        }

        const addHover = () => cursor.classList.add("cursor-hover")
        const removeHover = () => cursor.classList.remove("cursor-hover")

        window.addEventListener("mousemove", handleMove)
        document.querySelectorAll("button, a").forEach(el => {
            el.addEventListener("mouseenter", addHover)
            el.addEventListener("mouseleave", removeHover)
        })

        return () => {
            window.removeEventListener("mousemove", handleMove)
            document.querySelectorAll("button, a").forEach(el => {
                el.removeEventListener("mouseenter", addHover)
                el.removeEventListener("mouseleave", removeHover)
            })
        }
    }, [])

    return <div className="custom-cursor" />
}

export default CustomCursor
