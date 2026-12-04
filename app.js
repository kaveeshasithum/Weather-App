// ==========================================================
// WEATHER INFORMATION
// ==========================================================

function getWeatherInfo(code) {

    if (code === 0) {

        return {
            condition: "Clear Sky",
            description: "The sky is clear with plenty of sunshine.",
            icon: "fa-sun",
            background: "sunny.jpg"
        };

    }

    if (code === 1 || code === 2) {

        return {
            condition: "Partly Cloudy",
            description: "The sky is partly cloudy.",
            icon: "fa-cloud-sun",
            background: "cloudy.jpg"
        };

    }

    if (code === 3) {

        return {
            condition: "Cloudy",
            description: "The sky is overcast with clouds.",
            icon: "fa-cloud",
            background: "cloudy.jpg"
        };

    }

    if ([45, 48].includes(code)) {

        return {
            condition: "Fog",
            description: "Foggy weather conditions.",
            icon: "fa-smog",
            background: "cloudy.jpg"
        };
    }


    if ([51, 53, 55, 56, 57].includes(code)) {

        return {
            condition: "Drizzle",
            description: "Light rain or drizzle.",
            icon: "fa-cloud-rain",
            background: "rain.jpg"
        };
    }

    if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) {

        return {
            condition: "Rain",
            description: "Rain is expected in this area.",
            icon: "fa-cloud-showers-heavy",
            background: "rain.jpg"
        };
    }

    if ([71, 73, 75, 77, 85, 86].includes(code)) {

        return {
            condition: "Snow",
            description: "Snowfall conditions.",
            icon: "fa-snowflake",
            background: "cloudy.jpg"
        };
    }


    if ([95, 96, 99].includes(code)) {

        return {
            condition: "Thunderstorm",
            description: "Thunderstorm with possible rain.",
            icon: "fa-cloud-bolt",
            background: "rain.jpg"
        };
    }

    return {
        condition: "Unknown",
        description: "Weather information unavailable.",
        icon: "fa-cloud",
        background: "cloudy.jpg"
    };
}

// ==========================================================
// Serch city
// ==========================================================

async function searchCity(city) {
    let condition = document.getElementById("condition");
    let searchButton = document.getElementById("searchButton");


    // Loading Animation

    condition.textContent = "Loading...";
    searchButton.disabled = true;
    searchButton.innerHTML =
        '<i class="fa-solid fa-spinner fa-spin"></i>';


    try {

        // GEOCODING API
        let geoURL =
            `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=10&language=en&format=json`;

        let geoResponse = await fetch(geoURL);


        if (!geoResponse.ok) {
            throw new Error("City search failed.");
        }

        let geoData = await geoResponse.json();
        // Check city

        if (!geoData.results || geoData.results.length === 0) {
            throw new Error("City not found. Please enter a valid city name.");

        }


        // Get lacation

        let location = geoData.results[0];


        // wether data
        await getWeather(

            location.latitude,
            location.longitude,
            location.name,
            location.country

        );

    }


    catch (error) {

        console.error(error);

        condition.textContent = "Search Failed";

        document.getElementById("weatherDescription").textContent =
            error.message;

    }


    finally {

        // Restore Search Button
        searchButton.disabled = false;

        searchButton.innerHTML =
            '<i class="fa-solid fa-magnifying-glass"></i>';

    }

}



// ==========================================================
// Get wether Data
// ==========================================================

async function getWeather(latitude, longitude, city, country) {

    try {
        let weatherURL =

            `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,pressure_msl,wind_speed_10m&timezone=auto&wind_speed_unit=kmh`;


        // fetch api data

        let response = await fetch(weatherURL);

        if (!response.ok) {
            throw new Error("Unable to get weather data.");
        }
        let data = await response.json();

        // Dispaly wether

        displayWeather(data, city, country);

    }


    catch (error) {

        console.error(error);

        document.getElementById("condition").textContent =
            "Unable to Load";

        document.getElementById("weatherDescription").textContent =
            "Weather information could not be loaded. Please try again.";

    }
}



// ==========================================================
// Dispaly wether
// ==========================================================

function displayWeather(data, city, country) {
    let current = data.current;

    
    let weather = getWeatherInfo(current.weather_code);


    document.getElementById("cityName").textContent =
        city + ", " + country;

    document.getElementById("temperature").textContent =

        Math.round(current.temperature_2m) + "°C";


    document.getElementById("condition").textContent =

        weather.condition;

    document.getElementById("feelsLike").textContent =

        Math.round(current.apparent_temperature) + "°C";



    document.getElementById("humidity").textContent =

        current.relative_humidity_2m + "%";

  

    document.getElementById("windSpeed").textContent =

        current.wind_speed_10m + " km/h";



    document.getElementById("pressure").textContent =

        current.pressure_msl + " hPa";

  

    document.getElementById("weatherDescription").textContent =
        weather.description;


    document.getElementById("mainIcon").className =

        "fa-solid " + weather.icon + " weather-icon";
    // Change blackgroud  Image

    let background = document.getElementById("weatherBackground");
    background.style.backgroundImage =
        `linear-gradient(
            rgba(0, 25, 50, 0.50),
            rgba(0, 20, 50, 0.75)
        ), url("${weather.background}")`;

}



// ==========================================================
// Serch
// ==========================================================

document.getElementById("searchForm").addEventListener("submit", function (event) {
    event.preventDefault();
  
    let city = document.getElementById("cityInput").value.trim();
    
    if (city === "") {

        alert("Please enter a city name.");
        return;

    }

    // Serch city
    searchCity(city);

});

// ==========================================================
// Default city
// ==========================================================
searchCity("Colombo");