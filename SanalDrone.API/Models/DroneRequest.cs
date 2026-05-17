namespace SanalDrone.API.Models
{
    public class DroneRequest
    {
        public string Il { get; set; } = string.Empty;

        public string Ilce { get; set; } = string.Empty;

        public string Mahalle { get; set; } = string.Empty;

        public string MahalleId { get; set; } = string.Empty;

        public string Ada { get; set; } = string.Empty;

        public string Parsel { get; set; } = string.Empty;

        public string RenderMode { get; set; } = "ParcelShorts";

        public string? VoiceoverText { get; set; }

        public string? Voice { get; set; } = "nova";

        public string? VideoTitle { get; set; }

        public string? VideoAdaParsel { get; set; }

        public string? VideoLocation { get; set; }

        // Virgülle ayrılmış kısa özellik etiketleri (sol panel), örn: "Sahil 3 km,Yola Cepheli"
        public string? VideoTags { get; set; }

        public string DroneDistance { get; set; } = "normal";

        // Seçenekler: default | orbital | approach | topdown | cinematic | spiral | reveal | flyover | perimeter
        public string CameraScenario { get; set; } = "default";

        public int DurationSeconds { get; set; } = 20;

        // Boş bırakılırsa sistem temp klasörüne kaydedilir
        public string? OutputFolder { get; set; }

        // Overlay pozisyon ofsetleri (piksel, 1080×1920 uzayında)
        public int BadgeOffsetX { get; set; } = 0;
        public int BadgeOffsetY { get; set; } = 0;
        public int TagsOffsetX  { get; set; } = 0;
        public int TagsOffsetY  { get; set; } = 0;
        public int CardOffsetX  { get; set; } = 0;
        public int CardOffsetY  { get; set; } = 0;

        // Logo (base64 data URL — boş bırakılırsa logo eklenmez)
        public string? LogoDataUrl { get; set; }
        public int LogoX     { get; set; } = 820;
        public int LogoY     { get; set; } = 60;
        public int LogoWidth { get; set; } = 200;
    }
}