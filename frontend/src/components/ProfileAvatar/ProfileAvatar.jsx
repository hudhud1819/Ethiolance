import { useEffect, useState } from "react";
import { apiRequest } from "../../services/api";

const imageCache = new Map();

function isDisplayableImageUrl(value) {
  return typeof value === "string" && /^(https?:|data:image\/|blob:)/i.test(value);
}

export default function ProfileAvatar({ userId, name, imageUrl, className = "" }) {
  const displayableImageUrl = isDisplayableImageUrl(imageUrl) ? imageUrl : "";
  const [resolvedImage, setResolvedImage] = useState(displayableImageUrl || imageCache.get(Number(userId)) || "");

  useEffect(() => {
    const id = Number(userId);
    if (displayableImageUrl) {
      imageCache.set(id, displayableImageUrl);
      setResolvedImage(displayableImageUrl);
      return;
    }
    setResolvedImage("");
    if (!id || !Number.isFinite(id)) return;
    if (imageCache.has(id)) {
      setResolvedImage(imageCache.get(id));
      return;
    }
    let active = true;
    apiRequest(`/profiles/public/${id}`)
      .then((data) => {
        const url = data?.profile?.profileImageUrl || "";
        imageCache.set(id, url);
        if (active) setResolvedImage(url);
      })
      .catch(() => { imageCache.set(id, ""); });
    return () => { active = false; };
  }, [userId, displayableImageUrl]);

  return resolvedImage
    ? <img className={className} src={resolvedImage} alt={`${name || "User"} profile`} onError={() => { imageCache.delete(Number(userId)); setResolvedImage(""); }} />
    : <span className={className}>{(name || "U").trim().charAt(0).toUpperCase()}</span>;
}
