using Microsoft.AspNetCore.Mvc;
using SanalDrone.API.Models;
using SanalDrone.API.Services;

namespace SanalDrone.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class DroneController : ControllerBase
    {
        private readonly TkgmService _tkgm;
        private readonly RenderService _render;
        private readonly DroneVideoEngine _video;
        private readonly TextToSpeechService _textToSpeech;

        public DroneController(
            TkgmService tkgm,
            RenderService render,
            DroneVideoEngine video,
            TextToSpeechService textToSpeech)
        {
            _tkgm = tkgm;
            _render = render;
            _video = video;
            _textToSpeech = textToSpeech;
        }

        [HttpPost("generate")]
        public async Task<IActionResult> GenerateVideo([FromBody] DroneRequest request)
        {
            string? workDir = null;

            try
            {
                ValidateRequest(request);

                string renderMode = NormalizeRenderMode(request.RenderMode);

                Console.WriteLine("[VIDEO JOB] VoiceoverText empty: " + string.IsNullOrWhiteSpace(request.VoiceoverText));
                Console.WriteLine("[VIDEO JOB] VoiceoverText length: " + (request.VoiceoverText?.Length ?? 0));
                Console.WriteLine("[VIDEO JOB] Voice: " + (request.Voice ?? "-"));
                Console.WriteLine("[VIDEO JOB] RenderMode from request: " + (request.RenderMode ?? "-"));
                Console.WriteLine("[VIDEO JOB] Normalized RenderMode: " + renderMode);

                workDir = Path.Combine(
                    Path.GetTempPath(),
                    "SanalDrone",
                    Guid.NewGuid().ToString()
                );

                Directory.CreateDirectory(workDir);

                Console.WriteLine("[VIDEO JOB] Started");
                Console.WriteLine("[VIDEO JOB] WorkDir: " + workDir);
                Console.WriteLine("[VIDEO JOB] Location: " + request.Il + " / " + request.Ilce + " / " + request.Mahalle);
                Console.WriteLine("[VIDEO JOB] Ada/Parsel: " + request.Ada + "/" + request.Parsel);

                string geoJson = await _tkgm.GetParselGeoJsonAsync(
                    request.MahalleId,
                    request.Ada,
                    request.Parsel
                );

                string framesDir = await _render.RecordMapFramesAsync(
                    geoJson,
                    workDir,
                    renderMode
                );

                string rawVideoPath = Path.Combine(workDir, "raw_video.mp4");

                await _video.CompileFramesToVideoAsync(
                    framesDir,
                    rawVideoPath
                );

                string? audioPath = null;

                if (!string.IsNullOrWhiteSpace(request.VoiceoverText))
                {
                    string voiceoverPath = Path.Combine(workDir, "voiceover.mp3");

                    Console.WriteLine("[VIDEO JOB] TTS requested.");
                    Console.WriteLine("[VIDEO JOB] Voiceover output path: " + voiceoverPath);

                    try
                    {
                        audioPath = await _textToSpeech.GenerateSpeechAsync(
                            request.VoiceoverText,
                            voiceoverPath,
                            request.Voice
                        );

                        Console.WriteLine("[VIDEO JOB] TTS result path: " + (audioPath ?? "-"));
                        Console.WriteLine("[VIDEO JOB] TTS file exists: " + (!string.IsNullOrWhiteSpace(audioPath) && System.IO.File.Exists(audioPath)));
                    }
                    catch (Exception ttsEx)
                    {
                        Console.WriteLine("[VIDEO JOB WARNING] TTS failed. Continuing without audio.");
                        Console.WriteLine("[VIDEO JOB WARNING] " + ttsEx.Message);

                        audioPath = null;
                    }
                }
                else
                {
                    Console.WriteLine("[VIDEO JOB] TTS skipped because VoiceoverText is empty.");
                }

                string finalVideoPath = Path.Combine(workDir, "final_video.mp4");

                await _video.CreateFinalVideoAsync(
                    rawVideoPath,
                    audioPath,
                    finalVideoPath,
                    request.Il,
                    request.Ilce,
                    request.Mahalle,
                    request.Ada,
                    request.Parsel
                );

                Console.WriteLine("[VIDEO JOB] Completed");
                Console.WriteLine("[VIDEO JOB] FinalVideo: " + finalVideoPath);

                return Ok(new
                {
                    Message = "Video successfully generated!",
                    Directory = workDir,
                    RawVideo = rawVideoPath,
                    Voiceover = audioPath,
                    VoiceoverExists = !string.IsNullOrWhiteSpace(audioPath) && System.IO.File.Exists(audioPath),
                    FinalVideo = finalVideoPath,
                    RenderMode = renderMode
                });
            }
            catch (Exception ex)
            {
                Console.WriteLine("[VIDEO JOB ERROR] " + ex.Message);
                Console.WriteLine(ex.StackTrace);

                return StatusCode(500, new
                {
                    Error = ex.Message,
                    StackTrace = ex.StackTrace,
                    Directory = workDir
                });
            }
        }

        private static string NormalizeRenderMode(string? renderMode)
        {
            if (string.IsNullOrWhiteSpace(renderMode))
            {
                return "ParcelShorts";
            }

            if (string.Equals(renderMode.Trim(), "Premium3D", StringComparison.OrdinalIgnoreCase))
            {
                return "Premium3D";
            }

            return "ParcelShorts";
        }

        private static void ValidateRequest(DroneRequest request)
        {
            if (request == null)
            {
                throw new ArgumentException("Request boş olamaz.");
            }

            if (string.IsNullOrWhiteSpace(request.MahalleId))
            {
                throw new ArgumentException("MahalleId zorunludur.");
            }

            if (string.IsNullOrWhiteSpace(request.Ada))
            {
                throw new ArgumentException("Ada zorunludur.");
            }

            if (string.IsNullOrWhiteSpace(request.Parsel))
            {
                throw new ArgumentException("Parsel zorunludur.");
            }
        }
    }
}