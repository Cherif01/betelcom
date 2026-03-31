import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AddCongerComponent } from './add-conger.component';

describe('AddCongerComponent', () => {
  let component: AddCongerComponent;
  let fixture: ComponentFixture<AddCongerComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AddCongerComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AddCongerComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
