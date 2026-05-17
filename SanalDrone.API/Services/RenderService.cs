using PuppeteerSharp;

namespace SanalDrone.API.Services
{
    public class GoogleTileUsageStats
    {
        public int TotalRequests { get; set; }
        public int SuccessfulRequests { get; set; }
        public int FailedRequests { get; set; }

        public decimal EstimatedCostUsd
        {
            get
            {
                const decimal pricePer1000RequestsUsd = 6.00m;
                return TotalRequests / 1000m * pricePer1000RequestsUsd;
            }
        }
    }

    public class RenderService
    {
        private readonly IConfiguration _configuration;

        public RenderService(IConfiguration configuration)
        {
            _configuration = configuration;
        }

        public async Task<string> RecordMapFramesAsync(
            string geoJson,
            string workDirPath,
            string renderMode,
            string droneDistance = "normal",
            string cameraScenario = "default",
            int durationSeconds = 20,
            string overlayTitle = "SATILIK PARSEL",
            string overlayPlot = "",
            string overlayLocation = "",
            string[]? overlayTags = null,
            int badgeOffsetX = 0, int badgeOffsetY = 0,
            int tagsOffsetX  = 0, int tagsOffsetY  = 0,
            int cardOffsetX  = 0, int cardOffsetY  = 0,
            string? logoDataUrl = null,
            int logoX = 820, int logoY = 60, int logoWidth = 200)
        {
            const int renderFps = 24;
            durationSeconds = Math.Clamp(durationSeconds, 5, 120);
            int totalFrames = renderFps * durationSeconds;
            const int screenshotDelayMs = 5;
            const int jpegQuality = 88;

            const int viewportWidth = 1080;
            const int viewportHeight = 1920;

            string normalizedRenderMode = NormalizeRenderMode(renderMode);

            double distanceMultiplier = droneDistance switch
            {
                "cok_yakin" => 0.4,
                "yakin"     => 0.65,
                "uzak"      => 1.6,
                "cok_uzak"  => 2.8,
                _           => 1.0
            };

            var cesiumApiKey = _configuration["GooglePhotorealistic3DTiles:ApiKey"];

            if (string.IsNullOrWhiteSpace(geoJson))
            {
                throw new ArgumentException("GeoJson cannot be empty.", nameof(geoJson));
            }

            if (string.IsNullOrWhiteSpace(workDirPath))
            {
                throw new ArgumentException("Work directory path cannot be empty.", nameof(workDirPath));
            }

            if (normalizedRenderMode == "Premium3D" && string.IsNullOrWhiteSpace(cesiumApiKey))
            {
                throw new InvalidOperationException("Premium3D seçildi ama GooglePhotorealistic3DTiles:ApiKey yapılandırılmamış.");
            }

            Directory.CreateDirectory(workDirPath);

            string framesDir = Path.Combine(workDirPath, "frames");

            if (Directory.Exists(framesDir))
            {
                Directory.Delete(framesDir, recursive: true);
            }

            Directory.CreateDirectory(framesDir);

            var browserFetcher = new BrowserFetcher();
            await browserFetcher.DownloadAsync();

            var viewportOptions = new ViewPortOptions
            {
                Width = viewportWidth,
                Height = viewportHeight
            };

            var launchOptions = new LaunchOptions
            {
                Headless = true,
                Timeout = 0,
                DefaultViewport = viewportOptions,
                Args = new[]
                {
                    "--no-sandbox",
                    "--disable-setuid-sandbox",
                    "--disable-dev-shm-usage",

                    "--enable-webgl",
                    "--enable-gpu",
                    "--ignore-gpu-blocklist",
                    "--enable-accelerated-2d-canvas",
                    "--enable-accelerated-video-decode",
                    "--enable-zero-copy",

                    "--ignore-certificate-errors",
                    "--allow-file-access-from-files"
                }
            };

            using var browser = await Puppeteer.LaunchAsync(launchOptions);
            using var page = await browser.NewPageAsync();

            await page.SetUserAgentAsync(
                "SanalDroneRenderer/1.0 (+https://localhost; contact: firat.brk@gmail.com)"
            );

            page.DefaultNavigationTimeout = 0;
            page.DefaultTimeout = 0;

            var googleTileStats = new GoogleTileUsageStats();

            static bool IsGoogle3DTileRequest(string? url)
            {
                return !string.IsNullOrWhiteSpace(url)
                    && url.Contains("tile.googleapis.com", StringComparison.OrdinalIgnoreCase)
                    && url.Contains("/v1/3dtiles/", StringComparison.OrdinalIgnoreCase);
            }

            page.Console += (_, e) =>
            {
                Console.WriteLine("[BROWSER CONSOLE] " + e.Message.Text);
            };

            page.PageError += (_, e) =>
            {
                Console.WriteLine("[BROWSER ERROR] " + e.Message);
            };

            page.Request += (_, e) =>
            {
                var url = e.Request.Url;

                if (IsGoogle3DTileRequest(url))
                {
                    googleTileStats.TotalRequests++;
                }
            };

            page.Response += (_, e) =>
            {
                var url = e.Response.Url;

                if ((int)e.Response.Status == 401 || (int)e.Response.Status == 403)
                {
                    Console.WriteLine("[HTTP AUTH FAILED] " + (int)e.Response.Status + " " + url);
                }

                if (IsGoogle3DTileRequest(url))
                {
                    if (e.Response.Ok)
                    {
                        googleTileStats.SuccessfulRequests++;
                    }
                    else
                    {
                        googleTileStats.FailedRequests++;
                        Console.WriteLine("[GOOGLE TILE RESPONSE FAILED] " + (int)e.Response.Status + " " + url);
                    }
                }
            };

            page.RequestFailed += (_, e) =>
            {
                var url = e.Request.Url;

                Console.WriteLine("[REQUEST FAILED] " + url);

                if (IsGoogle3DTileRequest(url))
                {
                    googleTileStats.FailedRequests++;
                }
            };

            string htmlPath = Path.Combine(
                AppContext.BaseDirectory,
                "Templates",
                "CesiumMap.html"
            );

            if (!File.Exists(htmlPath))
            {
                throw new FileNotFoundException("CesiumMap.html bulunamadı.", htmlPath);
            }

            string htmlUrl = new Uri(htmlPath).AbsoluteUri;

            await page.GoToAsync(htmlUrl, new NavigationOptions
            {
                Timeout = 0
            });

            await page.WaitForSelectorAsync("#cesiumContainer", new WaitForSelectorOptions
            {
                Timeout = 30000
            });

            string[] tagsArray = overlayTags ?? Array.Empty<string>();

            await page.EvaluateFunctionAsync(
                @"(totalFrames, fps, durationSeconds, width, height, renderMode, distanceMult, scenario,
                   ovTitle, ovPlot, ovLocation, ovTags) => {
                    window.totalRenderFrames = totalFrames;
                    window.renderFps = fps;
                    window.renderDurationSeconds = durationSeconds;
                    window.renderWidth = width;
                    window.renderHeight = height;
                    window.renderMode = renderMode || 'ParcelShorts';
                    window.enableGoogle3DTiles = window.renderMode === 'Premium3D';
                    window.cameraDistanceMultiplier = distanceMult || 1.0;
                    window.cameraScenario = scenario || 'default';

                    window.overlayTitle    = ovTitle    || 'SATILIK PARSEL';
                    window.overlayPlot     = ovPlot     || '';
                    window.overlayLocation = ovLocation || '';
                    window.overlayTags     = ovTags     || [];

                    console.log('[RENDER CONFIG] mode:', window.renderMode);
                    console.log('[RENDER CONFIG] enableGoogle3DTiles:', window.enableGoogle3DTiles);
                    console.log('[RENDER CONFIG] totalRenderFrames:', totalFrames);
                    console.log('[RENDER CONFIG] fps:', fps);
                    console.log('[RENDER CONFIG] durationSeconds:', durationSeconds);
                    console.log('[RENDER CONFIG] size:', width + 'x' + height);
                    console.log('[RENDER CONFIG] cameraDistanceMultiplier:', window.cameraDistanceMultiplier);
                    console.log('[RENDER CONFIG] cameraScenario:', window.cameraScenario);
                    console.log('[RENDER CONFIG] overlayTitle:', window.overlayTitle);
                    console.log('[RENDER CONFIG] overlayTags:', window.overlayTags);
                }",
                totalFrames,
                renderFps,
                durationSeconds,
                viewportWidth,
                viewportHeight,
                normalizedRenderMode,
                distanceMultiplier,
                cameraScenario,
                overlayTitle,
                overlayPlot,
                overlayLocation,
                tagsArray
            );

            await page.EvaluateFunctionAsync(
                @"(bx, by, tx, ty, cx, cy) => {
                    window.overlayBadgeOffset = { x: bx, y: by };
                    window.overlayTagsOffset  = { x: tx, y: ty };
                    window.overlayCardOffset  = { x: cx, y: cy };
                }",
                badgeOffsetX, badgeOffsetY,
                tagsOffsetX,  tagsOffsetY,
                cardOffsetX,  cardOffsetY
            );

            await page.EvaluateFunctionAsync(
                @"(dataUrl, x, y, width) => {
                    window.overlayLogoDataUrl = dataUrl || '';
                    window.overlayLogoOffset  = { x: x, y: y };
                    window.overlayLogoWidth   = width || 200;
                }",
                logoDataUrl ?? string.Empty,
                logoX, logoY, logoWidth
            );

            await Task.Delay(1000);

            await page.EvaluateFunctionAsync(
                @"(geoJson, apiKey) => {
                    window.isSceneReady = false;

                    if (!window.loadParcel) {
                        console.error('window.loadParcel bulunamadı.');
                        window.isSceneReady = true;
                        return false;
                    }

                    try {
                        window.loadParcel(geoJson, apiKey)
                            .then(function(result) {
                                console.log('loadParcel promise tamamlandı:', result);
                                window.isSceneReady = true;
                            })
                            .catch(function(error) {
                                console.error('loadParcel promise hata:', error);
                                window.isSceneReady = true;
                            });

                        return true;
                    } catch (error) {
                        console.error('loadParcel çağırma hatası:', error);
                        window.isSceneReady = true;
                        return false;
                    }
                }",
                geoJson,
                cesiumApiKey ?? string.Empty
            );

            try
            {
                await page.WaitForFunctionAsync(
                    "() => window.isSceneReady === true",
                    new WaitForFunctionOptions
                    {
                        Timeout = 60000
                    }
                );

                Console.WriteLine("[RENDER] Scene ready oldu.");
            }
            catch
            {
                Console.WriteLine("[RENDER WARNING] Scene ready 60 saniyede olmadı. Yine de frame alınacak.");
            }

            await Task.Delay(1500);

            var screenshotOptions = new ScreenshotOptions
            {
                Type = ScreenshotType.Jpeg,
                Quality = jpegQuality,
                FullPage = false
            };

            Console.WriteLine("[RENDER] Frame kayıt başladı. Total frames: " + totalFrames);
            Console.WriteLine("[RENDER] Render FPS: " + renderFps);
            Console.WriteLine("[RENDER] Screenshot format: JPEG quality " + jpegQuality);
            Console.WriteLine("[RENDER] Screenshot delay ms: " + screenshotDelayMs);
            Console.WriteLine("[RENDER] Output format: 1080x1920 vertical");
            Console.WriteLine("[RENDER] RenderMode: " + normalizedRenderMode);
            Console.WriteLine("[RENDER] GPU mode requested. SwiftShader disabled.");

            for (int i = 1; i <= totalFrames; i++)
            {
                await page.EvaluateFunctionAsync(
                    @"(frameIndex) => {
                        try {
                            if (window.renderFrame) {
                                window.renderFrame(frameIndex);
                            }
                        } catch (error) {
                            console.error('renderFrame hata:', error);
                        }
                    }",
                    i
                );

                if (screenshotDelayMs > 0)
                {
                    await Task.Delay(screenshotDelayMs);
                }

                string framePath = Path.Combine(
                    framesDir,
                    "frame_" + i.ToString("D4") + ".jpg"
                );

                await page.ScreenshotAsync(framePath, screenshotOptions);

                if (i == 1 || i % 48 == 0 || i == totalFrames)
                {
                    Console.WriteLine("[RENDER] Frame kaydedildi: " + i + "/" + totalFrames);
                }
            }

            int savedFrameCount = Directory.GetFiles(framesDir, "frame_*.jpg").Length;

            Console.WriteLine("[RENDER] Frame kayıt tamamlandı.");
            Console.WriteLine("[RENDER] Beklenen frame sayısı: " + totalFrames);
            Console.WriteLine("[RENDER] Kaydedilen frame sayısı: " + savedFrameCount);

            if (savedFrameCount != totalFrames)
            {
                Console.WriteLine("[RENDER WARNING] Frame sayısı beklenenden farklı. Video süresi kısa olabilir.");
            }

            Console.WriteLine("[TILE USAGE] Total Google 3D Tile Requests: " + googleTileStats.TotalRequests);
            Console.WriteLine("[TILE USAGE] Successful Tile Requests: " + googleTileStats.SuccessfulRequests);
            Console.WriteLine("[TILE USAGE] Failed Tile Requests: " + googleTileStats.FailedRequests);
            Console.WriteLine("[TILE USAGE] Estimated Cost USD: " + googleTileStats.EstimatedCostUsd.ToString("0.0000"));

            await browser.CloseAsync();

            return framesDir;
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
    }
}