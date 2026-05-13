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
            string parsel)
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

            IMediaInfo videoInfo = await FFmpeg.GetMediaInfo(rawVideoPath);

            IVideoStream videoStream =
                videoInfo.VideoStreams.FirstOrDefault()
                ?? throw new Exception("Video stream not found.");

            string locationText = $"{SafeUpper(il)} / {SafeUpper(ilce)} / {SafeUpper(mahalle)}";
            string plotText = $"ADA {ada} / PARSEL {parsel}";
            string titleText = "SATILIK PARSEL";

            string fontPath = "C\\:/Windows/Fonts/arial.ttf";

            string safeTitleText = EscapeDrawText(titleText);
            string safeLocationText = EscapeDrawText(locationText);
            string safePlotText = EscapeDrawText(plotText);

            string overlayFilter =
                "drawbox=x=60:y=70:w=960:h=140:color=black@0.50:t=fill," +
                $"drawtext=fontfile='{fontPath}':text='{safeTitleText}':x=w/2-text_w/2:y=105:fontsize=58:fontcolor=white," +

                "drawbox=x=60:y=h-300:w=960:h=210:color=black@0.58:t=fill," +
                $"drawtext=fontfile='{fontPath}':text='{safePlotText}':x=w/2-text_w/2:y=h-265:fontsize=58:fontcolor=gold," +
                $"drawtext=fontfile='{fontPath}':text='{safeLocationText}':x=w/2-text_w/2:y=h-185:fontsize=34:fontcolor=white";

            bool hasAudio = !string.IsNullOrWhiteSpace(audioPath) && File.Exists(audioPath);

            IConversion conversion;

            if (hasAudio)
            {
                Console.WriteLine("[VIDEO ENGINE] Audio enabled: " + audioPath);

                IMediaInfo audioInfo = await FFmpeg.GetMediaInfo(audioPath!);

                IAudioStream audioStream =
                    audioInfo.AudioStreams.FirstOrDefault()
                    ?? throw new Exception("Audio stream not found.");

                conversion = FFmpeg.Conversions.New()
                    .AddStream(videoStream)
                    .AddStream(audioStream)
                    .SetOutput(outputPath)
                    .SetOverwriteOutput(true)
                    .AddParameter($"-vf \"{overlayFilter}\"")
                    .AddParameter("-shortest")
                    .AddParameter("-c:v libx264 -preset veryfast -crf 21 -pix_fmt yuv420p")
                    .AddParameter("-c:a aac -b:a 160k");
            }
            else
            {
                Console.WriteLine("[VIDEO ENGINE] Audio disabled.");

                conversion = FFmpeg.Conversions.New()
                    .AddStream(videoStream)
                    .SetOutput(outputPath)
                    .SetOverwriteOutput(true)
                    .AddParameter($"-vf \"{overlayFilter}\"")
                    .AddParameter("-c:v libx264 -preset veryfast -crf 21 -pix_fmt yuv420p");
            }

            await conversion.Start();
        }

        private static string SafeUpper(string? value)
        {
            return string.IsNullOrWhiteSpace(value)
                ? "-"
                : value.Trim().ToUpperInvariant();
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