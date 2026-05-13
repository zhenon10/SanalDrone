using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;

namespace SanalDrone.API.Services
{
    public class TextToSpeechService
    {
        private readonly HttpClient _httpClient;
        private readonly IConfiguration _configuration;

        public TextToSpeechService(HttpClient httpClient, IConfiguration configuration)
        {
            _httpClient = httpClient;
            _configuration = configuration;
        }

        public async Task<string?> GenerateSpeechAsync(
            string? text,
            string outputPath,
            string? voice = null)
        {
            if (string.IsNullOrWhiteSpace(text))
            {
                return null;
            }

            string apiKey =
                _configuration["OpenAI:ApiKey"]
                ?? Environment.GetEnvironmentVariable("OpenAI__ApiKey")
                ?? string.Empty;

            if (string.IsNullOrWhiteSpace(apiKey))
            {
                throw new InvalidOperationException("OpenAI:ApiKey is not configured.");
            }

            Directory.CreateDirectory(Path.GetDirectoryName(outputPath)!);

            if (File.Exists(outputPath))
            {
                File.Delete(outputPath);
            }

            string selectedVoice = string.IsNullOrWhiteSpace(voice)
                ? "nova"
                : voice.Trim();

            string cleanText = NormalizeVoiceoverText(text);

            var requestBody = new
            {
                model = "gpt-4o-mini-tts",
                voice = selectedVoice,
                input = cleanText,
                response_format = "mp3",
                instructions = "Türkçe konuş. Doğal, güven veren, emlak tanıtım videosuna uygun, net ve akıcı bir seslendirme yap. Çok hızlı konuşma."
            };

            using var request = new HttpRequestMessage(
                HttpMethod.Post,
                "https://api.openai.com/v1/audio/speech"
            );

            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", apiKey);

            request.Content = new StringContent(
                JsonSerializer.Serialize(requestBody),
                Encoding.UTF8,
                "application/json"
            );

            using var response = await _httpClient.SendAsync(request);

            if (!response.IsSuccessStatusCode)
            {
                string error = await response.Content.ReadAsStringAsync();
                throw new Exception($"OpenAI TTS error ({(int)response.StatusCode}): {error}");
            }

            await using Stream responseStream = await response.Content.ReadAsStreamAsync();
            await using FileStream fileStream = File.Create(outputPath);

            await responseStream.CopyToAsync(fileStream);

            Console.WriteLine("[TTS] Voiceover generated: " + outputPath);

            return outputPath;
        }

        private static string NormalizeVoiceoverText(string text)
        {
            string value = text.Trim();

            value = value
                .Replace("\r\n", " ")
                .Replace("\n", " ")
                .Replace("\r", " ");

            while (value.Contains("  "))
            {
                value = value.Replace("  ", " ");
            }

            return value;
        }
    }
}