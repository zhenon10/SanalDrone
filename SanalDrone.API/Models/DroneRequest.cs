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
    }
}