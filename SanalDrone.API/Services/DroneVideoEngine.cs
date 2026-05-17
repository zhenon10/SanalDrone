using Xabe.FFmpeg;

namespace SanalDrone.API.Services
{
    public class DroneVideoEngine
    {
        public DroneVideoEngine()
        {
            string ffmpegDir = Path.Combine(AppContext.BaseDirectory, "Tools", "ffmpeg");

            if (!File.Exists(Path.Combine(ffmpegDir, "ffmpeg.exe")))
            {
                throw new FileNotFoundException(
                    "ffmpeg.exe bulunamadı. Beklenen klasör: " + ffmpegDir,
                    Path.Combine(ffmpegDir, "ffmpeg.exe")
                );
            }

            if (!File.Exists(Path.Combine(ffmpegDir, "ffprobe.exe")))
            {
                throw new FileNotFoundException(
                    "ffprobe.exe bulunamadı. Beklenen klasör: " + ffmpegDir,
                    Path.Combine(ffmpegDir, "ffprobe.exe")
                );
            }

            FFmpeg.SetExecutablesPath(ffmpegDir);
        }

        public async Task CompileFramesToVideoAsync(string framesDir, string outputVideoPath)
        {
            const int inputFps = 24;
            const int outputFps = 30;

            if (string.IsNullOrWhiteSpace(framesDir))
            {
                throw new ArgumentException("Frames directory cannot be empty.", nameof(framesDir));
            }

            if (string.IsNullOrWhiteSpace(outputVideoPath))
            {
                throw new ArgumentException("Output video path cannot be empty.", nameof(outputVideoPath));
            }

            if (!Directory.Exists(framesDir))
            {
                throw new DirectoryNotFoundException("Frames directory not found: " + framesDir);
            }

            Directory.CreateDirectory(Path.GetDirectoryName(outputVideoPath)!);

            string inputPattern = Path.Combine(framesDir, "frame_%04d.jpg");

            int frameCount = Directory.GetFiles(framesDir, "frame_*.jpg").Length;

            Console.WriteLine("[VIDEO ENGINE] Frames directory: " + framesDir);
            Console.WriteLine("[VIDEO ENGINE] Frame count: " + frameCount);
            Console.WriteLine("[VIDEO ENGINE] Input FPS: " + inputFps);
            Console.WriteLine("[VIDEO ENGINE] Output FPS: " + outputFps);
            Console.WriteLine("[VIDEO ENGINE] Expected duration at " + inputFps + " FPS: " + (frameCount / (double)inputFps).ToString("0.00") + " seconds");

            if (frameCount == 0)
            {
                throw new InvalidOperationException("Frame bulunamadı: " + framesDir);
            }

            if (!File.Exists(Path.Combine(framesDir, "frame_0001.jpg")))
            {
                throw new FileNotFoundException("İlk frame bulunamadı. Beklenen dosya: frame_0001.jpg");
            }

            if (File.Exists(outputVideoPath))
            {
                File.Delete(outputVideoPath);
            }

            var conversion = FFmpeg.Conversions.New()
                .AddParameter($"-framerate {inputFps} -i \"{inputPattern}\"")
                .AddParameter($"-r {outputFps} -c:v libx264 -preset veryfast -crf 21 -pix_fmt yuv420p")
                .SetOutput(outputVideoPath)
                .SetOverwriteOutput(true);

            await conversion.Start();
        }

        public async Task CreateFinalVideoAsync(
            string rawVideoPath,
            string? audioPath,
            string outputPath,
            string il,
            string ilce,
            string mahalle,
            string ada,
            string parsel,
            string? customTitle = null,
            string? customAdaParsel = null,
            string? customLocation = null)
        {
            if (string.IsNullOrWhiteSpace(rawVideoPath))
            {
                throw new ArgumentException("Raw video path cannot be empty.", nameof(rawVideoPath));
            }

            if (string.IsNullOrWhiteSpace(outputPath))
            {
                throw new ArgumentException("Output path cannot be empty.", nameof(outputPath));
            }

            if (!File.Exists(rawVideoPath))
            {
                throw new FileNotFoundException("Raw video file not found.", rawVideoPath);
            }

            Directory.CreateDirectory(Path.GetDirectoryName(outputPath)!);

            if (File.Exists(outputPath))
            {
                File.Delete(outputPath);
            }

            // Overlay artık HTML katmanında (CesiumMap.html) render edilip frame'lere baked.
            // Bu adım yalnızca ses miksajı yapar; video stream'i yeniden encode etmez.
            bool hasAudio = !string.IsNullOrWhiteSpace(audioPath) && File.Exists(audioPath);

            if (!hasAudio)
            {
                Console.WriteLine("[VIDEO ENGINE] Ses yok — video doğrudan kopyalanıyor.");
                File.Copy(rawVideoPath, outputPath);
                return;
            }

            Console.WriteLine("[VIDEO ENGINE] Ses miksajı: " + audioPath);

            var conversion = FFmpeg.Conversions.New()
                .AddParameter($"-i \"{rawVideoPath}\"")
                .AddParameter($"-i \"{audioPath}\"")
                .SetOutput(outputPath)
                .SetOverwriteOutput(true)
                .AddParameter("-map 0:v")
                .AddParameter("-map 1:a")
                .AddParameter("-c:v copy")
                .AddParameter("-c:a aac -b:a 160k")
                .AddParameter("-shortest");

            await conversion.Start();
        }

        private static string EscapeDrawText(string value)
        {
            return value
                .Replace("\\", "\\\\")
                .Replace(":", "\\:")
                .Replace("'", "\\'")
                .Replace(",", "\\,");
        }
    }
}