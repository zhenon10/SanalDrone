using System.Text.Json;
using SanalDrone.API.Models;

namespace SanalDrone.API.Services
{
    public class TkgmService
    {
        private const string ParselSorguOrigin = "https://parselsorgu.tkgm.gov.tr";
        private const string CbsApiBase = "https://cbsapi.tkgm.gov.tr/megsiswebapi.v3.1/api";

        private readonly HttpClient _client;

        public TkgmService(HttpClient client)
        {
            _client = client;
            _client.DefaultRequestHeaders.Add("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0 Safari/537.36");
            _client.DefaultRequestHeaders.Add("X-Requested-With", "XMLHttpRequest");
        }

        public async Task<IReadOnlyList<TkgmModel>> GetIllerAsync()
        {
            string url = $"{ParselSorguOrigin}/app/modules/administrativeQuery/data/ilListe.json";
            string json = await GetRawAsync(url);
            return ParseIdTextFeatureCollection(json);
        }

        public async Task<IReadOnlyList<TkgmModel>> GetIlcelerAsync(string ilId)
        {
            if (string.IsNullOrWhiteSpace(ilId))
                throw new ArgumentException("ilId is required.", nameof(ilId));

            string url = $"{CbsApiBase}/idariYapi/ilceListe/{Uri.EscapeDataString(ilId.Trim())}";
            string json = await GetRawAsync(url);
            return ParseIdTextFeatureCollection(json);
        }

        public async Task<IReadOnlyList<TkgmModel>> GetMahallelerAsync(string ilceId)
        {
            if (string.IsNullOrWhiteSpace(ilceId))
                throw new ArgumentException("ilceId is required.", nameof(ilceId));

            string url = $"{CbsApiBase}/idariYapi/mahalleListe/{Uri.EscapeDataString(ilceId.Trim())}";
            string json = await GetRawAsync(url);
            return ParseIdTextFeatureCollection(json);
        }

        public async Task<string> GetParselGeoJsonAsync(string mahalleId, string ada, string parsel)
        {
            string url = $"{CbsApiBase}/parsel/{mahalleId}/{ada}/{parsel}";
            return await GetRawAsync(url);
        }

        private async Task<string> GetRawAsync(string url)
        {
            var request = new HttpRequestMessage(HttpMethod.Get, url);
            request.Headers.TryAddWithoutValidation("Accept", "application/json, text/javascript, */*; q=0.01");
            request.Headers.TryAddWithoutValidation("Origin", ParselSorguOrigin);
            request.Headers.TryAddWithoutValidation("Referer", $"{ParselSorguOrigin}/");

            var response = await _client.SendAsync(request);

            if (!response.IsSuccessStatusCode)
            {
                string errorDetail = await response.Content.ReadAsStringAsync();
                throw new Exception($"TKGM Error ({(int)response.StatusCode}): {errorDetail}");
            }

            return await response.Content.ReadAsStringAsync();
        }

        private static IReadOnlyList<TkgmModel> ParseIdTextFeatureCollection(string json)
        {
            using var doc = JsonDocument.Parse(json);
            var root = doc.RootElement;
            if (root.ValueKind != JsonValueKind.Object ||
                !root.TryGetProperty("type", out var typeEl) ||
                !string.Equals(typeEl.GetString(), "FeatureCollection", StringComparison.Ordinal) ||
                !root.TryGetProperty("features", out var features) ||
                features.ValueKind != JsonValueKind.Array)
            {
                return Array.Empty<TkgmModel>();
            }

            var list = new List<TkgmModel>();
            foreach (var feature in features.EnumerateArray())
            {
                if (!feature.TryGetProperty("properties", out var props) || props.ValueKind != JsonValueKind.Object)
                    continue;

                string id = props.TryGetProperty("id", out var idEl)
                    ? idEl.ValueKind switch
                    {
                        JsonValueKind.Number => idEl.GetRawText(),
                        JsonValueKind.String => idEl.GetString() ?? string.Empty,
                        _ => string.Empty
                    }
                    : string.Empty;

                string text = props.TryGetProperty("text", out var textEl) && textEl.ValueKind == JsonValueKind.String
                    ? textEl.GetString() ?? string.Empty
                    : string.Empty;

                if (string.IsNullOrEmpty(id) && string.IsNullOrEmpty(text))
                    continue;

                list.Add(new TkgmModel { Id = id, Text = text });
            }

            return list;
        }
    }
}
