function toggleDarkMode() {
    document.body.classList.toggle('dark-mode') }

function searchpizza() {
const searchterm=document.getElementById('searchInput').value.toLowerCase();

const pizzas=document.querySelectorAll('.pizzas');
let matches=0;

pizzas.forEach(function(pizza) {
    const pizzaname=pizza.getAttribute('data-name').toLowerCase();

    if(pizzaname.includes(searchterm)){
        pizza.style.display= "inline-block";
        matches++;
    }
    else{
        pizza.style.display="none";
    }

});

document.getElementById('noResults').hidden = matches > 0;
}
